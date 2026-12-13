import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { LegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/entity/legal-entity-bank-account.dto';
import type { CreateLegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/request/create-legal-entity-bank-account.dto';
import type { PlaceBankAccountHoldDto } from '@domain/party-bank-accounts/dto/request/place-bank-account-hold.dto';
import type { UpdateLegalEntityBankAccountDto } from '@domain/party-bank-accounts/dto/request/update-legal-entity-bank-account.dto';
import { PartyBankAccountsDomainService } from '@domain/party-bank-accounts/services/party-bank-accounts.service';
import { SupplierLeEnrollmentsDomainService } from '@domain/supplier-le-enrollments/services/supplier-le-enrollments.service';
import { Injectable } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { PartyBankAccountHolderType } from '@/db/schema';

@Injectable()
export class LegalEntityBankAccountsService {
  constructor(
    private readonly partiesService: PartiesDomainService,
    private readonly bankAccountsService: PartyBankAccountsDomainService,
    private readonly leEnrollmentsService: SupplierLeEnrollmentsDomainService,
  ) {}

  // Adds a bank account to a legal entity's party
  async create(dto: CreateLegalEntityBankAccountDto): Promise<CreateResponseDto<LegalEntityBankAccountDto>> {
    const { legalEntityId, ...data } = dto;
    const partyId = await this.partiesService.requireLegalEntityPartyId(legalEntityId);
    const created = await this.bankAccountsService.create(partyId, data);
    return { ...created, data: LegalEntityBankAccountDto.fromParty(created.data, legalEntityId) };
  }

  // Replaces a legal entity account's details, refused when a legal entity could no longer pay it by its preferred method
  async update(dto: UpdateLegalEntityBankAccountDto): Promise<SuccessResponseDto> {
    const { id, legalEntityId, ...data } = dto;
    await this.bankAccountsService.findLegalEntityAccountById(id, legalEntityId);
    await this.leEnrollmentsService.assertStillPayable(id, {
      countryCode: data.countryCode,
      currencyCode: data.currencyCode,
      upiId: data.upiId || null,
    });
    return this.bankAccountsService.update(id, data);
  }

  // Activates or retires a legal entity account; one a payout holds can't be retired
  async setActive(id: string, isActive: boolean, legalEntityId: string): Promise<SuccessResponseDto> {
    await this.bankAccountsService.findLegalEntityAccountById(id, legalEntityId);
    return this.bankAccountsService.setActive(id, isActive);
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
  findById(id: string, legalEntityId: string): Promise<LegalEntityBankAccountDto> {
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

  // Removes a legal entity account no payout holds and no legal entity pays by a preferred method
  async delete(id: string, legalEntityId: string): Promise<SuccessResponseDto> {
    await this.bankAccountsService.findLegalEntityAccountById(id, legalEntityId);
    await this.leEnrollmentsService.assertNotPaidByMethod(id);
    return this.bankAccountsService.delete(id);
  }
}
