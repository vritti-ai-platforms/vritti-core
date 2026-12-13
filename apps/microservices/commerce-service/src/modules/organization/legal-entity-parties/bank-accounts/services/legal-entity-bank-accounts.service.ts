import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { LegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/entity/legal-entity-bank-account.dto';
import type { CreateLegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/request/create-legal-entity-bank-account.dto';
import type { ImportLegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/request/import-legal-entity-bank-account.dto';
import type { PlaceBankAccountHoldDto } from '@domain/party-bank-accounts/dto/request/place-bank-account-hold.dto';
import type { UpdateLegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/request/update-legal-entity-bank-account.dto';
import { PartyBankAccountsDomainService } from '@domain/party-bank-accounts/services/party-bank-accounts.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { PartyBankAccountHolderType } from '@/db/schema';

export const ImportOutcomeValues = { CREATED: 'CREATED', EXISTING: 'EXISTING' } as const;
export type ImportOutcome = (typeof ImportOutcomeValues)[keyof typeof ImportOutcomeValues];

export interface ImportedLegalEntityBankAccount {
  outcome: ImportOutcome;
  account: LegalEntityBankAccountDto;
}

@Injectable()
export class LegalEntityBankAccountsService {
  private readonly logger = new Logger(LegalEntityBankAccountsService.name);

  constructor(
    private readonly partiesService: PartiesDomainService,
    private readonly bankAccountsService: PartyBankAccountsDomainService,
  ) {}

  // Adds a bank account to a legal entity's party
  async create(dto: CreateLegalEntityBankAccountDto): Promise<CreateResponseDto<LegalEntityBankAccountDto>> {
    const { legalEntityId, ...data } = dto;
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    const created = await this.bankAccountsService.create(partyId, data);
    return { ...created, data: LegalEntityBankAccountDto.fromParty(created.data, legalEntityId) };
  }

  // Brings an account in under the id it had in core, so payouts naming it stay valid; a second run finds it there
  async import(dto: ImportLegalEntityBankAccountDto): Promise<ImportedLegalEntityBankAccount> {
    const { id, legalEntityId, ...data } = dto;
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    const ownerId = await this.bankAccountsService.findPartyIdOf(id);
    if (ownerId === partyId) {
      return {
        outcome: ImportOutcomeValues.EXISTING,
        account: await this.bankAccountsService.findLegalEntityAccountById(id, legalEntityId),
      };
    }
    if (ownerId !== undefined) {
      throw new ConflictException({
        label: 'Account Id Taken',
        detail: `Bank account ${id} already belongs to another party, so it can't be moved to this legal entity.`,
      });
    }
    const entity = await this.bankAccountsService.createWithId(partyId, id, data);
    this.logger.log(`Imported bank account ${id} for legal entity ${legalEntityId}`);
    return {
      outcome: ImportOutcomeValues.CREATED,
      account: LegalEntityBankAccountDto.from({ ...entity, legalEntityId }),
    };
  }

  // Changes some of a legal entity account's details, keeping the rest as they are
  async update(dto: UpdateLegalEntityBankAccountDto): Promise<SuccessResponseDto> {
    const current = await this.bankAccountsService.findLegalEntityAccountById(dto.id, dto.legalEntityId);
    return this.bankAccountsService.update(dto.id, {
      accountName: dto.accountName ?? current.accountName,
      accountNumber: dto.accountNumber ?? current.accountNumber,
      bankCode: dto.bankCode ?? current.bankCode,
      bankName: dto.bankName ?? current.bankName,
      branchName: dto.branchName === undefined ? current.branchName : dto.branchName,
      countryCode: current.countryCode,
      currencyCode: current.currencyCode,
      iban: current.iban,
      swiftCode: current.swiftCode,
      upiId: current.upiId,
      isPrimary: current.isPrimary,
    });
  }

  // Holds an account for a payout
  placeHold(hold: PlaceBankAccountHoldDto): Promise<SuccessResponseDto> {
    return this.bankAccountsService.placeHold(hold);
  }

  // Lifts a payout's hold
  releaseHold(holderType: PartyBankAccountHolderType, holderId: string): Promise<SuccessResponseDto> {
    return this.bankAccountsService.releaseHold(holderType, holderId);
  }

  // Returns a legal entity party's account, limited to one legal entity when named
  findById(id: string, legalEntityId?: string): Promise<LegalEntityBankAccountDto> {
    return this.bankAccountsService.findLegalEntityAccountById(id, legalEntityId);
  }

  // Returns a page of a legal entity's accounts
  findForTable(
    legalEntityId: string,
    page: TablePageRequest,
  ): Promise<{ result: LegalEntityBankAccountDto[]; count: number }> {
    return this.bankAccountsService.findLegalEntityAccountsForTable(legalEntityId, page);
  }

  // Returns the active legal entity account a payout may pay into
  findForPayout(bankAccountId: string): Promise<LegalEntityBankAccountDto> {
    return this.bankAccountsService.findLegalEntityAccountForPayout(bankAccountId);
  }

  // Returns the listed legal entity accounts
  findByIds(ids: string[]): Promise<LegalEntityBankAccountDto[]> {
    return this.bankAccountsService.findLegalEntityAccountsByIds(ids);
  }

  // Lists a legal entity's accounts
  list(legalEntityId: string): Promise<LegalEntityBankAccountDto[]> {
    return this.bankAccountsService.listLegalEntityAccounts(legalEntityId);
  }

  // Removes a legal entity account no payout holds
  async delete(id: string, legalEntityId?: string): Promise<SuccessResponseDto> {
    await this.bankAccountsService.findLegalEntityAccountById(id, legalEntityId);
    return this.bankAccountsService.delete(id);
  }
}
