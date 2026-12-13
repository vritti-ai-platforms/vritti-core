import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TablePageRequest, type TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq } from '@vritti/api-sdk/drizzle-orm';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult } from '@vritti/api-sdk/select';
import {
  type NewPartyBankAccount,
  type PartyBankAccount,
  type PartyBankAccountHolderType,
  PartyBankAccountHolderTypeValues,
  parties,
  partyBankAccounts,
} from '@/db/schema';
import { assertBankAccountDetails } from '../bank-account-rules';
import { LegalEntityBankAccountDto } from '../dto/entity/legal-entity-bank-account.dto';
import { PartyBankAccountDto } from '../dto/entity/party-bank-account.dto';
import type { CreatePartyBankAccountFieldsDto } from '../dto/request/create-party-bank-account-fields.dto';
import type { PartyBankAccountFieldsDto } from '../dto/request/party-bank-account-fields.dto';
import type { PlaceBankAccountHoldDto } from '../dto/request/place-bank-account-hold.dto';
import { PartyBankAccountsDomainRepository } from '../repositories/party-bank-accounts.repository';

@Injectable()
export class PartyBankAccountsDomainService {
  private readonly logger = new Logger(PartyBankAccountsDomainService.name);

  private static readonly FIELD_MAP: FieldMap = {
    accountName: { column: partyBankAccounts.accountName, type: 'string' },
    countryCode: { column: partyBankAccounts.countryCode, type: 'string' },
    currencyCode: { column: partyBankAccounts.currencyCode, type: 'string' },
    accountNumber: { column: partyBankAccounts.accountNumber, type: 'string' },
    iban: { column: partyBankAccounts.iban, type: 'string' },
    bankCode: { column: partyBankAccounts.bankCode, type: 'string' },
    swiftCode: { column: partyBankAccounts.swiftCode, type: 'string' },
    bankName: { column: partyBankAccounts.bankName, type: 'string' },
    branchName: { column: partyBankAccounts.branchName, type: 'string' },
    upiId: { column: partyBankAccounts.upiId, type: 'string' },
    isPrimary: { column: partyBankAccounts.isPrimary, type: 'boolean' },
    isActive: { column: partyBankAccounts.isActive, type: 'boolean' },
  };

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly repository: PartyBankAccountsDomainRepository,
  ) {}

  // Creates a bank account for a party, clearing any existing primary when this one is primary
  async create(
    partyId: string,
    data: CreatePartyBankAccountFieldsDto,
  ): Promise<CreateResponseDto<PartyBankAccountDto>> {
    const entity = await this.insert(partyId, data, {});
    return { success: true, message: 'Bank account added successfully.', data: PartyBankAccountDto.from(entity) };
  }

  // Creates a bank account under an id chosen elsewhere — an account moved in from core keeps its id
  createWithId(partyId: string, id: string, data: CreatePartyBankAccountFieldsDto): Promise<PartyBankAccount> {
    return this.insert(partyId, data, { id });
  }

  // Replaces a bank account's details, enforcing at most one primary per party via clear-then-set; its status changes
  // only through setActive
  async update(id: string, data: PartyBankAccountFieldsDto): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Bank account not found.');

    const fields = this.toFields(data);
    await this.assertNotOnRecord(existing.partyId, fields, id);

    const isPrimary = data.isPrimary ?? existing.isPrimary;
    if (isPrimary && !existing.isActive) {
      throw new ConflictException({
        label: 'Account Inactive',
        detail: 'An inactive account cannot be the primary payee. Activate it first.',
      });
    }

    await this.database.runInTransaction(async () => {
      if (isPrimary && !existing.isPrimary) {
        await this.repository.clearPrimaryForParty(existing.partyId, id);
      }
      await this.repository.update(id, { ...fields, isPrimary });
    });

    this.logger.log(`Updated bank account: ${id}`);
    return { success: true, message: `Bank account "${data.accountName}" updated successfully.` };
  }

  // Activates or retires a bank account; the primary account must stay active
  async setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Bank account not found.');
    if (!isActive && existing.isPrimary) {
      throw new ConflictException({
        label: 'Primary In Use',
        detail: 'The primary account must stay active. Set another account as primary before retiring this one.',
      });
    }
    if (!isActive) await this.assertNotHeld(id);
    await this.repository.update(id, { isActive });
    this.logger.log(`${isActive ? 'Activated' : 'Deactivated'} bank account: ${id}`);
    return { success: true, message: isActive ? 'Bank account activated.' : 'Bank account deactivated.' };
  }

  // Holds a legal entity's account for a payout, so it can't be removed or retired while the payout pays into it
  async placeHold(hold: PlaceBankAccountHoldDto): Promise<SuccessResponseDto> {
    const account = await this.findLegalEntityAccountForPayout(hold.bankAccountId);
    if (account.legalEntityId !== hold.legalEntityId) {
      throw new BadRequestException({
        label: 'Invalid Bank Account',
        detail: 'A payout can only use bank accounts of its own legal entity.',
        errors: [{ field: 'bankAccountId', message: 'Belongs to another legal entity' }],
      });
    }
    await this.repository.upsertHold({
      bankAccountId: hold.bankAccountId,
      holderType: hold.holderType,
      holderId: hold.holderId,
      gatewayCode: hold.holderType === PartyBankAccountHolderTypeValues.PAYOUT_ACCOUNT ? hold.gatewayCode : null,
    });
    this.logger.log(`Held bank account ${hold.bankAccountId} for ${hold.holderType} ${hold.holderId}`);
    return { success: true, message: `Bank account "${account.accountName}" held for payouts.` };
  }

  // Lifts a payout's hold, whichever account it was on
  async releaseHold(holderType: PartyBankAccountHolderType, holderId: string): Promise<SuccessResponseDto> {
    await this.repository.deleteHold(holderType, holderId);
    this.logger.log(`Released the bank account hold of ${holderType} ${holderId}`);
    return { success: true, message: 'Bank account hold released.' };
  }

  // Returns a legal entity party's account, limited to one legal entity when the caller names it
  async findLegalEntityAccountById(id: string, legalEntityId?: string): Promise<LegalEntityBankAccountDto> {
    const row = await this.repository.findLegalEntityAccountById(id);
    if (!row || (legalEntityId !== undefined && row.legalEntityId !== legalEntityId)) {
      throw new NotFoundException('Bank account not found.');
    }
    return LegalEntityBankAccountDto.from(row);
  }

  // Returns the party an account belongs to, if the account exists
  async findPartyIdOf(id: string): Promise<string | undefined> {
    const account = await this.repository.findById(id);
    return account?.partyId;
  }

  // Returns paginated bank accounts of a party for the data table
  async findForTable(partyId: string, state: TableState): Promise<{ result: PartyBankAccountDto[]; count: number }> {
    const filterWhere = FilterProcessor.buildWhere(state.filters, PartyBankAccountsDomainService.FIELD_MAP);
    const searchWhere = FilterProcessor.buildSearch(state.search, PartyBankAccountsDomainService.FIELD_MAP);
    const where = and(eq(partyBankAccounts.partyId, partyId), filterWhere, searchWhere) || undefined;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, PartyBankAccountsDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result: rows, count } = await this.repository.findForTable({
      where,
      orderBy: orderBy.length > 0 ? orderBy : [desc(partyBankAccounts.isPrimary), asc(partyBankAccounts.createdAt)],
      limit,
      offset,
    });

    return { result: rows.map(PartyBankAccountDto.from), count };
  }

  // Returns a page of one legal entity's accounts, for the organization structure
  async findLegalEntityAccountsForTable(
    legalEntityId: string,
    page: TablePageRequest,
  ): Promise<{ result: LegalEntityBankAccountDto[]; count: number }> {
    const fieldMap = PartyBankAccountsDomainService.FIELD_MAP;
    const orderBy = FilterProcessor.buildOrderBy(page.sort, fieldMap);
    const { limit = 20, offset = 0 } = page.pagination;
    const { result, count } = await this.repository.findLegalEntityAccounts({
      where: and(
        eq(parties.legalEntityId, legalEntityId),
        FilterProcessor.buildWhere(page.filters, fieldMap),
        FilterProcessor.buildSearch(page.search, fieldMap),
      ),
      orderBy: orderBy.length > 0 ? orderBy : [desc(partyBankAccounts.isPrimary), asc(partyBankAccounts.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(LegalEntityBankAccountDto.from), count };
  }

  // Returns a legal entity's active account a payout may pay into, refusing any other as a field error
  async findLegalEntityAccountForPayout(bankAccountId: string): Promise<LegalEntityBankAccountDto> {
    const row = await this.repository.findLegalEntityAccountById(bankAccountId);
    if (!row) {
      throw new BadRequestException({
        label: 'Invalid Bank Account',
        detail: "The bank account isn't one of a legal entity's in this organization.",
        errors: [{ field: 'bankAccountId', message: 'Unknown bank account' }],
      });
    }
    if (!row.isActive) {
      throw new BadRequestException({
        label: 'Invalid Bank Account',
        detail: `"${row.accountName}" is retired. Activate it on the legal entity before paying out into it.`,
        errors: [{ field: 'bankAccountId', message: 'Bank account is retired' }],
      });
    }
    return LegalEntityBankAccountDto.from(row);
  }

  // Returns the listed accounts that are legal entities'
  async findLegalEntityAccountsByIds(ids: string[]): Promise<LegalEntityBankAccountDto[]> {
    const rows = await this.repository.findLegalEntityAccountsByIds(ids);
    return rows.map(LegalEntityBankAccountDto.from);
  }

  // Lists one legal entity's accounts, primary first
  async listLegalEntityAccounts(legalEntityId: string): Promise<LegalEntityBankAccountDto[]> {
    const { result } = await this.repository.findLegalEntityAccounts({
      where: eq(parties.legalEntityId, legalEntityId),
      orderBy: [desc(partyBankAccounts.isPrimary), asc(partyBankAccounts.createdAt)],
      limit: 200,
      offset: 0,
    });
    return result.map(LegalEntityBankAccountDto.from);
  }

  // Returns paginated active bank account options of a party for select dropdowns
  findForSelect(query: SelectOptionsQueryDto, partyId: string): Promise<SelectQueryResult> {
    return this.repository.findOptionsForSelect(partyId, query);
  }

  // Deletes a bank account by ID
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Bank account not found.');
    await this.assertNotHeld(id);
    await this.repository.delete(id);
    this.logger.log(`Deleted bank account: ${id}`);
    return { success: true, message: 'Bank account removed successfully.' };
  }

  // Checks and stores a party's account, clearing any existing primary when this one is primary
  private async insert(
    partyId: string,
    data: CreatePartyBankAccountFieldsDto,
    key: { id?: string },
  ): Promise<PartyBankAccount> {
    const partyExists = await this.repository.partyExists(partyId);
    if (!partyExists) throw new NotFoundException('Party not found.');

    const fields = this.toFields(data);
    await this.assertNotOnRecord(partyId, fields);

    const isPrimary = data.isPrimary ?? false;
    const isActive = data.isActive ?? true;
    if (isPrimary && !isActive) {
      throw new ConflictException({
        label: 'Invalid State',
        detail: 'A primary account must be active — an inactive account cannot be the primary payee.',
      });
    }

    const entity = await this.database.runInTransaction(async () => {
      if (isPrimary) {
        await this.repository.clearPrimaryForParty(partyId);
      }
      return this.repository.create({ ...key, partyId, ...fields, isPrimary, isActive });
    });

    this.logger.log(`Created bank account "${data.accountName}" for party ${partyId}`);
    return entity;
  }

  // Refuses to remove or retire an account a payout pays into, naming the gateways it pays out through
  private async assertNotHeld(id: string): Promise<void> {
    const holds = await this.repository.findHolds(id);
    if (holds.length === 0) return;
    const gateways = [...new Set(holds.flatMap((hold) => (hold.gatewayCode ? [hold.gatewayCode] : [])))];
    const channels = holds.filter((hold) => hold.holderType === PartyBankAccountHolderTypeValues.PAYOUT_CHANNEL).length;
    const uses = [
      gateways.length > 0 ? `via ${gateways.join(', ')}` : null,
      channels > 0 ? `by ${pluralize('payout scope', channels, true)}` : null,
    ].filter((use): use is string => use !== null);
    throw new ConflictException({
      label: 'Used For Payouts',
      detail: `This bank account is used for payouts ${uses.join(' and ')}. Move those payouts to another account in Vritti Cloud first.`,
    });
  }

  // Normalizes the account fields — account number and IBAN without spaces, upper-case like the bank code and SWIFT — and checks the account
  // details fit the bank country
  private toFields(data: PartyBankAccountFieldsDto): Omit<NewPartyBankAccount, 'partyId' | 'isPrimary' | 'isActive'> {
    const details = {
      countryCode: data.countryCode,
      accountNumber: data.accountNumber.replace(/\s+/g, '').toUpperCase(),
      iban: data.iban ? data.iban.replace(/\s+/g, '').toUpperCase() : null,
      bankCode: data.bankCode ? data.bankCode.toUpperCase() : null,
      upiId: data.upiId ?? null,
      bankName: data.bankName,
      branchName: data.branchName ?? null,
      swiftCode: data.swiftCode ? data.swiftCode.toUpperCase() : null,
    };
    assertBankAccountDetails(details);
    return { ...details, accountName: data.accountName, currencyCode: data.currencyCode };
  }

  // Throws when the party already has another account with this number or IBAN
  private async assertNotOnRecord(
    partyId: string,
    fields: Pick<NewPartyBankAccount, 'accountNumber' | 'iban'>,
    exceptId?: string,
  ): Promise<void> {
    const duplicate = await this.repository.findOnRecord(partyId, fields, exceptId);
    if (duplicate) {
      throw new ConflictException({
        label: 'Account Exists',
        detail: 'A bank account with this number or IBAN is already on record for this party.',
      });
    }
  }
}
