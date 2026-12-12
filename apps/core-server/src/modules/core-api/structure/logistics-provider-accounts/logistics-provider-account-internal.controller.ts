import type { LogisticsProviderAccountDto } from '@domain/logistics-provider-account/dto/entity/logistics-provider-account.dto';
import { CreateLogisticsProviderAccountDto } from '@domain/logistics-provider-account/dto/request/create-logistics-provider-account.dto';
import { UpdateLogisticsProviderAccountDto } from '@domain/logistics-provider-account/dto/request/update-logistics-provider-account.dto';
import type { LogisticsProviderAccountVerificationResponseDto } from '@domain/logistics-provider-account/dto/response/logistics-provider-account-verification-response.dto';
import type { LogisticsProviderAccountsPageResponseDto } from '@domain/logistics-provider-account/dto/response/logistics-provider-accounts-page-response.dto';
import type { LogisticsWebhookCheckStartedResponseDto } from '@domain/logistics-provider-account/dto/response/logistics-webhook-check-response.dto';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InternalTablePageDto } from '@/common/dto/request/internal-table-page.dto';
import { OrgId } from '@/security/decorators';
import {
  ApiCreateLogisticsProviderAccountInternal,
  ApiDeleteLogisticsProviderAccountInternal,
  ApiFindForTableLogisticsProviderAccountsInternal,
  ApiListLogisticsProviderAccountsInternal,
  ApiStartLogisticsWebhookCheckInternal,
  ApiUpdateLogisticsProviderAccountInternal,
  ApiVerifyLogisticsProviderAccountInternal,
} from './docs/logistics-provider-account-internal.docs';
import { LogisticsProviderAccountService } from './services/logistics-provider-account-api.service';

@ApiTags('Structure - Logistics Provider Accounts (internal)')
@Require(AuthType.Cloud)
@Controller('logistics-provider-accounts/internal')
export class LogisticsProviderAccountInternalController {
  private readonly logger = new Logger(LogisticsProviderAccountInternalController.name);

  constructor(private readonly accountService: LogisticsProviderAccountService) {}

  // Lists the organization's accounts at every logistics provider
  @Get()
  @ApiListLogisticsProviderAccountsInternal()
  list(): Promise<LogisticsProviderAccountDto[]> {
    this.logger.log('GET /logistics-provider-accounts/internal');
    return this.accountService.list();
  }

  // Resolves one table page from the page request cloud sends for the view state it holds
  @Post('table')
  @HttpCode(HttpStatus.OK)
  @ApiFindForTableLogisticsProviderAccountsInternal()
  findForTable(
    @OrgId() orgId: string,
    @Body() page: InternalTablePageDto,
  ): Promise<LogisticsProviderAccountsPageResponseDto> {
    this.logger.log(`POST /logistics-provider-accounts/internal/table — org ${orgId}`);
    return this.accountService.findForTablePage(page);
  }

  // Adds an account at a logistics provider
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateLogisticsProviderAccountInternal()
  create(
    @OrgId() orgId: string,
    @Body() dto: CreateLogisticsProviderAccountDto,
  ): Promise<CreateResponseDto<LogisticsProviderAccountDto>> {
    this.logger.log(`POST /logistics-provider-accounts/internal — ${dto.providerCode}`);
    return this.accountService.create(orgId, dto);
  }

  // Changes an account's label, mode, credentials, webhook secret or package pricing settings
  @Patch(':id')
  @ApiUpdateLogisticsProviderAccountInternal()
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLogisticsProviderAccountDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /logistics-provider-accounts/internal/${id}`);
    return this.accountService.update(id, dto);
  }

  // Has the provider check an account's stored credentials
  @Post(':id/verify')
  @HttpCode(HttpStatus.OK)
  @ApiVerifyLogisticsProviderAccountInternal()
  verify(@Param('id', ParseUUIDPipe) id: string): Promise<LogisticsProviderAccountVerificationResponseDto> {
    this.logger.log(`POST /logistics-provider-accounts/internal/${id}/verify`);
    return this.accountService.verify(id);
  }

  // Has the provider send a test update to the account's webhook, which makes the account ACTIVE when it arrives
  @Post(':id/webhook-check')
  @HttpCode(HttpStatus.OK)
  @ApiStartLogisticsWebhookCheckInternal()
  startWebhookCheck(@Param('id', ParseUUIDPipe) id: string): Promise<LogisticsWebhookCheckStartedResponseDto> {
    this.logger.log(`POST /logistics-provider-accounts/internal/${id}/webhook-check`);
    return this.accountService.startWebhookCheck(id);
  }

  // Removes an account no level ships with
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiDeleteLogisticsProviderAccountInternal()
  delete(@Param('id', ParseUUIDPipe) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /logistics-provider-accounts/internal/${id}`);
    return this.accountService.delete(id);
  }
}
