import { CreatePayoutAccountDto } from '@domain/party-bank-accounts/dto/request/create-payout-account.dto';
import { UpdatePayoutAccountDto } from '@domain/party-bank-accounts/dto/request/update-payout-account.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { RpcNatsHeaders } from '@vritti/platform/tenancy/nats';
import type { PayoutAccountDto } from './dto/entity/payout-account.dto';
import { LegalEntityPayoutAccountsService } from './services/legal-entity-payout-accounts.service';

@Controller()
export class LegalEntityPayoutAccountsController {
  private readonly logger = new Logger(LegalEntityPayoutAccountsController.name);

  constructor(private readonly service: LegalEntityPayoutAccountsService) {}

  // Adds a payout account to a legal entity's bank account
  @MessagePattern({ cmd: 'org.legalEntityParties.payoutAccounts.create' })
  create(
    @Payload() dto: CreatePayoutAccountDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<PayoutAccountDto>> {
    this.logger.log(`legalEntityParties.payoutAccounts.create — bankAccountId: ${dto.bankAccountId}`);
    return this.service.create(dto, headers);
  }

  // Changes a payout account's gateway account id
  @MessagePattern({ cmd: 'org.legalEntityParties.payoutAccounts.update' })
  update(@Payload() dto: UpdatePayoutAccountDto, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.payoutAccounts.update — id: ${dto.id}`);
    return this.service.update(dto, headers);
  }

  // Returns a page of a bank account's payout accounts from the page request cloud sends
  @MessagePattern({ cmd: 'org.legalEntityParties.payoutAccounts.table' })
  table(
    @Payload() data: { bankAccountId: string; page: TablePageRequest },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PayoutAccountDto[]; count: number }> {
    this.logger.log(`legalEntityParties.payoutAccounts.table — bankAccountId: ${data.bankAccountId}`);
    return this.service.findForTable(data.bankAccountId, data.page, headers);
  }

  // Lists a legal entity's payout accounts
  @MessagePattern({ cmd: 'org.legalEntityParties.payoutAccounts.list' })
  list(
    @Payload() data: { legalEntityId: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<PayoutAccountDto[]> {
    this.logger.log(`legalEntityParties.payoutAccounts.list — legalEntityId: ${data.legalEntityId}`);
    return this.service.list(data.legalEntityId, headers);
  }

  // Removes a payout account no payout channel has switched on
  @MessagePattern({ cmd: 'org.legalEntityParties.payoutAccounts.delete' })
  delete(@Payload() data: { id: string }, @RpcNatsHeaders() headers: NatsHeaders): Promise<SuccessResponseDto> {
    this.logger.log(`legalEntityParties.payoutAccounts.delete — id: ${data.id}`);
    return this.service.delete(data.id, headers);
  }
}
