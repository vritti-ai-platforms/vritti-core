import type { PayoutAccountRowDto } from '@domain/payout-accounts/dto/entity/payout-account-row.dto';
import { CreatePayoutAccountDto } from '@domain/payout-accounts/dto/request/create-payout-account.dto';
import { FindPayoutAccountConflictsDto } from '@domain/payout-accounts/dto/request/find-payout-account-conflicts.dto';
import { ListPayoutAccountsDto } from '@domain/payout-accounts/dto/request/list-payout-accounts.dto';
import { PayoutAccountIdDto } from '@domain/payout-accounts/dto/request/payout-account-id.dto';
import { PayoutAccountsTableDto } from '@domain/payout-accounts/dto/request/payout-accounts-table.dto';
import { UpdatePayoutAccountDto } from '@domain/payout-accounts/dto/request/update-payout-account.dto';
import type { PayoutAccountConflictsResponseDto } from '@domain/payout-accounts/dto/response/payout-account-conflicts-response.dto';
import type { PayoutAccountsPageResponseDto } from '@domain/payout-accounts/dto/response/payout-accounts-page-response.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PayoutAccountsRootService } from './services/payout-accounts-root.service';

@Controller()
export class PayoutAccountsRootController {
  private readonly logger = new Logger(PayoutAccountsRootController.name);

  constructor(private readonly service: PayoutAccountsRootService) {}

  // Adds a payout account to a bank account once its gateway account is checked
  @MessagePattern({ cmd: 'payments.payoutAccounts.create' })
  create(@Payload() dto: CreatePayoutAccountDto): Promise<PayoutAccountRowDto> {
    this.logger.log(
      `payoutAccounts.create — bank account: ${dto.bankAccountId}, config: ${dto.paymentGatewayConfigId}`,
    );
    return this.service.create(dto);
  }

  // Changes a payout account's gateway account id
  @MessagePattern({ cmd: 'payments.payoutAccounts.update' })
  update(@Payload() dto: UpdatePayoutAccountDto): Promise<SuccessResponseDto> {
    this.logger.log(`payoutAccounts.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Returns one payout account
  @MessagePattern({ cmd: 'payments.payoutAccounts.findById' })
  findById(@Payload() dto: PayoutAccountIdDto): Promise<PayoutAccountRowDto> {
    this.logger.log(`payoutAccounts.findById — id: ${dto.id}`);
    return this.service.findById(dto.id);
  }

  // Returns one page of a bank account's payout accounts for the data table
  @MessagePattern({ cmd: 'payments.payoutAccounts.table' })
  table(@Payload() dto: PayoutAccountsTableDto): Promise<PayoutAccountsPageResponseDto> {
    this.logger.log(`payoutAccounts.table — bank account: ${dto.bankAccountId}`);
    return this.service.table(dto.bankAccountId, dto.page);
  }

  // Lists every payout account of a legal entity, oldest first
  @MessagePattern({ cmd: 'payments.payoutAccounts.list' })
  list(@Payload() dto: ListPayoutAccountsDto): Promise<PayoutAccountRowDto[]> {
    this.logger.log(`payoutAccounts.list — legal entity: ${dto.legalEntityId}`);
    return this.service.list(dto.legalEntityId);
  }

  // Reports what a new or changed payout account would collide with
  @MessagePattern({ cmd: 'payments.payoutAccounts.findConflicts' })
  findConflicts(@Payload() dto: FindPayoutAccountConflictsDto): Promise<PayoutAccountConflictsResponseDto> {
    this.logger.log(`payoutAccounts.findConflicts — bank account: ${dto.bankAccountId}`);
    return this.service.findConflicts(dto);
  }

  // Removes a payout account no payout channel has switched on
  @MessagePattern({ cmd: 'payments.payoutAccounts.delete' })
  delete(@Payload() dto: PayoutAccountIdDto): Promise<SuccessResponseDto> {
    this.logger.log(`payoutAccounts.delete — id: ${dto.id}`);
    return this.service.delete(dto.id);
  }
}
