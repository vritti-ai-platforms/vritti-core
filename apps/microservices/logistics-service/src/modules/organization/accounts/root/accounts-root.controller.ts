import type { LogisticsProviderAccountDto } from '@domain/provider-accounts/dto/entity/logistics-provider-account.dto';
import { CreateLogisticsProviderAccountDto } from '@domain/provider-accounts/dto/request/create-logistics-provider-account.dto';
import { ProviderAccountIdDto } from '@domain/provider-accounts/dto/request/provider-account-id.dto';
import { ProviderAccountsTableDto } from '@domain/provider-accounts/dto/request/provider-accounts-table.dto';
import { UpdateLogisticsProviderAccountDto } from '@domain/provider-accounts/dto/request/update-logistics-provider-account.dto';
import type { LogisticsProviderAccountVerificationResponseDto } from '@domain/provider-accounts/dto/response/logistics-provider-account-verification-response.dto';
import type { LogisticsProviderAccountsPageResponseDto } from '@domain/provider-accounts/dto/response/logistics-provider-accounts-page-response.dto';
import type { LogisticsWebhookCheckStartedResponseDto } from '@domain/provider-accounts/dto/response/logistics-webhook-check-response.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { AccountsRootService } from './services/accounts-root.service';

@Controller()
export class AccountsRootController {
  private readonly logger = new Logger(AccountsRootController.name);

  constructor(private readonly service: AccountsRootService) {}

  // Adds an account at a logistics provider once the provider accepts its credentials
  @MessagePattern({ cmd: 'logistics.accounts.create' })
  create(@Payload() dto: CreateLogisticsProviderAccountDto): Promise<CreateResponseDto<LogisticsProviderAccountDto>> {
    this.logger.log(`accounts.create — provider: ${dto.providerCode}, mode: ${dto.mode}`);
    return this.service.create(dto);
  }

  // Changes an account's label, mode, credentials, webhook secret or package pricing settings
  @MessagePattern({ cmd: 'logistics.accounts.update' })
  update(@Payload() dto: UpdateLogisticsProviderAccountDto): Promise<SuccessResponseDto> {
    const { id, ...data } = dto;
    this.logger.log(`accounts.update — id: ${id}`);
    return this.service.update(id, data);
  }

  // Has the provider check an account's stored credentials
  @MessagePattern({ cmd: 'logistics.accounts.verify' })
  verify(@Payload() dto: ProviderAccountIdDto): Promise<LogisticsProviderAccountVerificationResponseDto> {
    this.logger.log(`accounts.verify — id: ${dto.id}`);
    return this.service.verify(dto.id);
  }

  // Has the provider send a test update to the account's webhook
  @MessagePattern({ cmd: 'logistics.accounts.startWebhookCheck' })
  startWebhookCheck(@Payload() dto: ProviderAccountIdDto): Promise<LogisticsWebhookCheckStartedResponseDto> {
    this.logger.log(`accounts.startWebhookCheck — id: ${dto.id}`);
    return this.service.startWebhookCheck(dto.id);
  }

  // Returns one page of the organization's accounts for the data table
  @MessagePattern({ cmd: 'logistics.accounts.table' })
  table(@Payload() dto: ProviderAccountsTableDto): Promise<LogisticsProviderAccountsPageResponseDto> {
    this.logger.log('accounts.table');
    return this.service.table(dto.page);
  }

  // Lists the organization's accounts at every logistics provider
  @MessagePattern({ cmd: 'logistics.accounts.list' })
  list(): Promise<LogisticsProviderAccountDto[]> {
    this.logger.log('accounts.list');
    return this.service.list();
  }

  // Removes an account no level ships with
  @MessagePattern({ cmd: 'logistics.accounts.delete' })
  delete(@Payload() dto: ProviderAccountIdDto): Promise<SuccessResponseDto> {
    this.logger.log(`accounts.delete — id: ${dto.id}`);
    return this.service.delete(dto.id);
  }
}
