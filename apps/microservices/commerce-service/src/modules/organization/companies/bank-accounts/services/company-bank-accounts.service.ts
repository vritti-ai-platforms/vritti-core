import type { PartyBankAccountDto } from '@domain/party-bank-accounts/dto/entity/party-bank-account.dto';
import { PartyBankAccountRowDto } from '@domain/party-bank-accounts/dto/entity/party-bank-account-row.dto';
import type { CreatePartyBankAccountFieldsDto } from '@domain/party-bank-accounts/dto/request/create-party-bank-account-fields.dto';
import type { PartyBankAccountFieldsDto } from '@domain/party-bank-accounts/dto/request/party-bank-account-fields.dto';
import { PartyBankAccountsDomainService } from '@domain/party-bank-accounts/services/party-bank-accounts.service';
import { SupplierLeEnrollmentsDomainService } from '@domain/supplier-le-enrollments/services/supplier-le-enrollments.service';
import { Injectable } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class CompanyBankAccountsService {
  constructor(
    private readonly bankAccountsService: PartyBankAccountsDomainService,
    private readonly leEnrollmentsService: SupplierLeEnrollmentsDomainService,
  ) {}

  // Creates a bank account for the company
  create(partyId: string, data: CreatePartyBankAccountFieldsDto): Promise<CreateResponseDto<PartyBankAccountDto>> {
    return this.bankAccountsService.create(partyId, data);
  }

  // Replaces a bank account's details, refused when a legal entity could no longer pay it by its preferred method
  async update(id: string, data: PartyBankAccountFieldsDto): Promise<SuccessResponseDto> {
    await this.leEnrollmentsService.assertStillPayable(id, {
      countryCode: data.countryCode,
      currencyCode: data.currencyCode,
      upiId: data.upiId || null,
    });
    return this.bankAccountsService.update(id, data);
  }

  // Activates or retires a bank account
  setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    return this.bankAccountsService.setActive(id, isActive);
  }

  // Returns the company's bank accounts for the data table, each with the fields its legal entities' payments need
  async findForTable(partyId: string, state: TableState): Promise<{ result: PartyBankAccountRowDto[]; count: number }> {
    const { result, count } = await this.bankAccountsService.findForTable(partyId, state);
    const required = await this.leEnrollmentsService.findFieldsRequiredForPayment(result.map((account) => account.id));
    return {
      result: result.map((account) =>
        PartyBankAccountRowDto.withRequiredForPayment(account, required.get(account.id) ?? []),
      ),
      count,
    };
  }

  // Removes a bank account no legal entity pays by a preferred method
  async delete(id: string): Promise<SuccessResponseDto> {
    await this.leEnrollmentsService.assertNotPaidByMethod(id);
    return this.bankAccountsService.delete(id);
  }
}
