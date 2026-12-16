import { Injectable, Logger } from '@nestjs/common';
import type { TablePageRequest } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { CreateLogisticsProviderAccountDto } from '../dto/request/create-logistics-provider-account.dto';
import type { UpdateLogisticsProviderAccountDto } from '../dto/request/update-logistics-provider-account.dto';
import type { LogisticsProviderAccountResponseDto } from '../dto/response/logistics-provider-account-response.dto';
import type { LogisticsProviderAccountVerificationResponseDto } from '../dto/response/logistics-provider-account-verification-response.dto';
import type { LogisticsProviderAccountsPageResponseDto } from '../dto/response/logistics-provider-accounts-page-response.dto';
import type { LogisticsWebhookCheckStartedResponseDto } from '../dto/response/logistics-webhook-check-response.dto';

@Injectable()
export class LogisticsProviderAccountService {
  private readonly logger = new Logger(LogisticsProviderAccountService.name);

  constructor(private readonly nats: NatsClientService) {}

  // Adds an account at a provider; logistics-service has the provider check the credentials before it saves them
  async create(
    orgId: string,
    dto: CreateLogisticsProviderAccountDto,
  ): Promise<CreateResponseDto<LogisticsProviderAccountResponseDto>> {
    this.logger.log(`logistics.accounts.create — org: ${orgId}, provider: ${dto.providerCode}`);
    return this.nats.send('logistics', 'logistics.accounts.create', dto);
  }

  // Changes an account; logistics-service has the provider check new credentials or a new mode first
  async update(id: string, dto: UpdateLogisticsProviderAccountDto): Promise<SuccessResponseDto> {
    this.logger.log(`logistics.accounts.update — id: ${id}`);
    return this.nats.send('logistics', 'logistics.accounts.update', { id, ...dto });
  }

  // Has the provider check an account's stored credentials
  async verify(id: string): Promise<LogisticsProviderAccountVerificationResponseDto> {
    this.logger.log(`logistics.accounts.verify — id: ${id}`);
    return this.nats.send('logistics', 'logistics.accounts.verify', { id });
  }

  // Has the provider send a test update to a test account's webhook, to check the URL registered there
  async startWebhookCheck(id: string): Promise<LogisticsWebhookCheckStartedResponseDto> {
    this.logger.log(`logistics.accounts.startWebhookCheck — id: ${id}`);
    return this.nats.send('logistics', 'logistics.accounts.startWebhookCheck', { id });
  }

  // Resolves a table page from the page request cloud sends, inside the organization the request names
  async findForTablePage(page: TablePageRequest): Promise<LogisticsProviderAccountsPageResponseDto> {
    this.logger.log('logistics.accounts.table');
    return this.nats.send('logistics', 'logistics.accounts.table', { page });
  }

  // Lists the organization's accounts at every provider
  async list(): Promise<LogisticsProviderAccountResponseDto[]> {
    this.logger.log('logistics.accounts.list');
    return this.nats.send('logistics', 'logistics.accounts.list', {});
  }

  // Removes an account no level ships with
  async delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`logistics.accounts.delete — id: ${id}`);
    return this.nats.send('logistics', 'logistics.accounts.delete', { id });
  }
}
