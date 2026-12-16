import { Injectable } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LegalEntityPartiesGatewayService } from '@/modules/commerce-gateway/org-api/legal-entity-parties/services/legal-entity-parties-gateway.service';
import type { CreatePayoutAccountDto } from '../dto/request/create-payout-account.dto';
import type { UpdatePayoutAccountDto } from '../dto/request/update-payout-account.dto';
import type { PayoutAccountDto } from '../dto/response/payout-account.dto';
import type { PayoutAccountsPageResponseDto } from '../dto/response/payout-accounts-page-response.dto';

@Injectable()
export class PayoutAccountService {
  constructor(private readonly legalEntityPartiesService: LegalEntityPartiesGatewayService) {}

  // Adds a payout account to a bank account; commerce checks the bank account and payments-service the gateway account
  async create(dto: CreatePayoutAccountDto): Promise<CreateResponseDto<PayoutAccountDto>> {
    return this.legalEntityPartiesService.payoutAccountsCreate(dto);
  }

  // Changes the gateway account id, which is classified again against the gateway's main account
  async update(id: string, dto: UpdatePayoutAccountDto): Promise<SuccessResponseDto> {
    return this.legalEntityPartiesService.payoutAccountsUpdate(id, dto);
  }

  // Resolves a table page of a bank account's payout accounts from the page request cloud sends
  async findForTablePage(bankAccountId: string, page: TablePageRequest): Promise<PayoutAccountsPageResponseDto> {
    return this.legalEntityPartiesService.payoutAccountsTable(bankAccountId, page);
  }

  // Lists every payout account of a legal entity for the payout channel picker
  async list(legalEntityId: string): Promise<PayoutAccountDto[]> {
    return this.legalEntityPartiesService.payoutAccountsList(legalEntityId);
  }

  // Removes a payout account no payout channel uses and releases its hold on the bank account
  async delete(id: string): Promise<SuccessResponseDto> {
    return this.legalEntityPartiesService.payoutAccountsDelete(id);
  }
}
