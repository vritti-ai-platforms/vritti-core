import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, desc, eq } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type SelectOptionsQueryDto, type SelectQueryResult } from '@vritti/api-sdk/select';
import { type NewPartyBankAccount, partyBankAccounts } from '@/db/schema';
import { assertBankAccountDetails } from '../bank-account-rules';
import { PartyBankAccountDto } from '../dto/entity/party-bank-account.dto';
import type { CreatePartyBankAccountFieldsDto } from '../dto/request/create-party-bank-account-fields.dto';
import type { PartyBankAccountFieldsDto } from '../dto/request/party-bank-account-fields.dto';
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
      return this.repository.create({ partyId, ...fields, isPrimary, isActive });
    });

    this.logger.log(`Created bank account "${data.accountName}" for party ${partyId}`);
    return { success: true, message: 'Bank account added successfully.', data: PartyBankAccountDto.from(entity) };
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
    await this.repository.update(id, { isActive });
    this.logger.log(`${isActive ? 'Activated' : 'Deactivated'} bank account: ${id}`);
    return { success: true, message: isActive ? 'Bank account activated.' : 'Bank account deactivated.' };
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

  // Returns paginated active bank account options of a party for select dropdowns
  findForSelect(query: SelectOptionsQueryDto, partyId: string): Promise<SelectQueryResult> {
    return this.repository.findOptionsForSelect(partyId, query);
  }

  // Deletes a bank account by ID
  async delete(id: string): Promise<SuccessResponseDto> {
    const existing = await this.repository.findById(id);
    if (!existing) throw new NotFoundException('Bank account not found.');
    await this.repository.delete(id);
    this.logger.log(`Deleted bank account: ${id}`);
    return { success: true, message: 'Bank account removed successfully.' };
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
