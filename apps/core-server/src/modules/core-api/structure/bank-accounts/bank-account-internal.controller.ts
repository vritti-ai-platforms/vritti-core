import type { LegalEntityBankAccountResponseDto } from '@commerce/legal-entity-parties/dto/response/legal-entity-bank-account-response.dto';
import type { LegalEntityBankAccountsPageResponseDto } from '@commerce/legal-entity-parties/dto/response/legal-entity-bank-accounts-page-response.dto';
import { CreatePartyBankAccountFieldsDto } from '@commerce/party-bank-accounts/dto/request/create-party-bank-account-fields.dto';
import { PartyBankAccountFieldsDto } from '@commerce/party-bank-accounts/dto/request/party-bank-account-fields.dto';
import { SetBankAccountActiveDto } from '@commerce/party-bank-accounts/dto/request/set-bank-account-active.dto';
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
  ApiCreateBankAccountInternal,
  ApiDeleteBankAccountInternal,
  ApiFindForTableByLegalEntityBankAccountsInternal,
  ApiGetBankAccountInternal,
  ApiListBankAccountsInternal,
  ApiSetBankAccountActiveInternal,
  ApiUpdateBankAccountInternal,
} from './docs/bank-account-internal.docs';
import { BankAccountService } from './services/bank-account-api.service';

// The cloud-facing surface: a legal entity's bank accounts in the shape Entity Details uses, forwarded to commerce
@ApiTags('Structure - Bank Accounts (internal)')
@Require(AuthType.Cloud)
@Controller('bank-accounts/internal')
export class BankAccountInternalController {
  private readonly logger = new Logger(BankAccountInternalController.name);

  constructor(private readonly bankAccountService: BankAccountService) {}

  // Adds a bank account to a legal entity of the organization
  @Post('legal-entity/:legalEntityId')
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateBankAccountInternal()
  create(
    @OrgId() orgId: string,
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
    @Body() dto: CreatePartyBankAccountFieldsDto,
  ): Promise<CreateResponseDto<LegalEntityBankAccountResponseDto>> {
    this.logger.log(`POST /bank-accounts/internal/legal-entity/${legalEntityId} — org ${orgId}`);
    return this.bankAccountService.create(orgId, legalEntityId, dto);
  }

  // Replaces a bank account's details
  @Patch('legal-entity/:legalEntityId/:id')
  @ApiUpdateBankAccountInternal()
  update(
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PartyBankAccountFieldsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /bank-accounts/internal/legal-entity/${legalEntityId}/${id}`);
    return this.bankAccountService.update(legalEntityId, id, dto);
  }

  // Activates or retires a bank account
  @Patch('legal-entity/:legalEntityId/:id/active')
  @ApiSetBankAccountActiveInternal()
  setActive(
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetBankAccountActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /bank-accounts/internal/legal-entity/${legalEntityId}/${id}/active`);
    return this.bankAccountService.setActive(legalEntityId, id, dto.isActive);
  }

  // Returns a single bank account
  @Get('legal-entity/:legalEntityId/:id')
  @ApiGetBankAccountInternal()
  findById(
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<LegalEntityBankAccountResponseDto> {
    this.logger.log(`GET /bank-accounts/internal/legal-entity/${legalEntityId}/${id}`);
    return this.bankAccountService.findById(legalEntityId, id);
  }

  // Resolves one table page of a legal entity's bank accounts from the page request cloud sends
  @Post('legal-entity/:legalEntityId/table')
  @HttpCode(HttpStatus.OK)
  @ApiFindForTableByLegalEntityBankAccountsInternal()
  findForTableByLegalEntity(
    @OrgId() orgId: string,
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
    @Body() page: InternalTablePageDto,
  ): Promise<LegalEntityBankAccountsPageResponseDto> {
    this.logger.log(`POST /bank-accounts/internal/legal-entity/${legalEntityId}/table — org ${orgId}`);
    return this.bankAccountService.findForTablePage(legalEntityId, page);
  }

  // Lists a legal entity's bank accounts
  @Get('legal-entity/:legalEntityId')
  @ApiListBankAccountsInternal()
  list(
    @OrgId() orgId: string,
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
  ): Promise<LegalEntityBankAccountResponseDto[]> {
    this.logger.log(`GET /bank-accounts/internal/legal-entity/${legalEntityId} — org ${orgId}`);
    return this.bankAccountService.listByLegalEntity(legalEntityId);
  }

  // Deletes a bank account
  @Delete('legal-entity/:legalEntityId/:id')
  @HttpCode(HttpStatus.OK)
  @ApiDeleteBankAccountInternal()
  delete(
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /bank-accounts/internal/legal-entity/${legalEntityId}/${id}`);
    return this.bankAccountService.delete(legalEntityId, id);
  }
}
