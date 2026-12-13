import { CreateBankAccountDto } from '@domain/bank-account/dto/request/create-bank-account.dto';
import { UpdateBankAccountDto } from '@domain/bank-account/dto/request/update-bank-account.dto';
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
  Query,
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
  ApiMoveBankAccountsToCommerceInternal,
  ApiUpdateBankAccountInternal,
} from './docs/bank-account-internal.docs';
import { BankAccountScopeQueryDto } from './dto/request/bank-account-scope-query.dto';
import type { BankAccountResponseDto } from './dto/response/bank-account-response.dto';
import type { BankAccountsPageResponseDto } from './dto/response/bank-accounts-page-response.dto';
import type { MoveBankAccountsResponseDto } from './dto/response/move-bank-accounts-response.dto';
import { BankAccountService } from './services/bank-account-api.service';

// The cloud-facing surface.
@ApiTags('Structure - Bank Accounts (internal)')
@Require(AuthType.Cloud)
@Controller('bank-accounts/internal')
export class BankAccountInternalController {
  private readonly logger = new Logger(BankAccountInternalController.name);

  constructor(private readonly bankAccountService: BankAccountService) {}

  // Resolves one table page of a legal entity's bank accounts from the page request cloud sends
  @Post('legal-entity/:legalEntityId/table')
  @HttpCode(HttpStatus.OK)
  @ApiFindForTableByLegalEntityBankAccountsInternal()
  findForTableByLegalEntity(
    @OrgId() orgId: string,
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
    @Body() page: InternalTablePageDto,
  ): Promise<BankAccountsPageResponseDto> {
    this.logger.log(`POST /bank-accounts/internal/legal-entity/${legalEntityId}/table — org ${orgId}`);
    return this.bankAccountService.findForTablePage(legalEntityId, page);
  }

  // Lists a legal entity's bank accounts
  @Get('legal-entity/:legalEntityId')
  @ApiListBankAccountsInternal()
  list(
    @OrgId() orgId: string,
    @Param('legalEntityId', ParseUUIDPipe) legalEntityId: string,
  ): Promise<BankAccountResponseDto[]> {
    this.logger.log(`GET /bank-accounts/internal/legal-entity/${legalEntityId} — org ${orgId}`);
    return this.bankAccountService.listByLegalEntity(legalEntityId);
  }

  // Creates a bank account for a legal entity of the organization
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateBankAccountInternal()
  create(
    @OrgId() orgId: string,
    @Body() dto: CreateBankAccountDto,
  ): Promise<CreateResponseDto<BankAccountResponseDto>> {
    this.logger.log(`POST /bank-accounts/internal — legal entity ${dto.legalEntityId} for org ${orgId}`);
    return this.bankAccountService.create(orgId, dto);
  }

  // Copies every core bank account of the organization into commerce under the same id and reports each check
  @Post('move-to-commerce')
  @HttpCode(HttpStatus.OK)
  @ApiMoveBankAccountsToCommerceInternal()
  moveToCommerce(@OrgId() orgId: string): Promise<MoveBankAccountsResponseDto> {
    this.logger.log(`POST /bank-accounts/internal/move-to-commerce — org ${orgId}`);
    return this.bankAccountService.moveToCommerce(orgId);
  }

  // Returns a single bank account
  @Get(':id')
  @ApiGetBankAccountInternal()
  findById(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() scope: BankAccountScopeQueryDto,
  ): Promise<BankAccountResponseDto> {
    this.logger.log(`GET /bank-accounts/internal/${id}`);
    return this.bankAccountService.findById(id, scope);
  }

  // Updates a bank account
  @Patch(':id')
  @ApiUpdateBankAccountInternal()
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() scope: BankAccountScopeQueryDto,
    @Body() dto: UpdateBankAccountDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /bank-accounts/internal/${id}`);
    return this.bankAccountService.update(id, dto, scope);
  }

  // Deletes a bank account
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiDeleteBankAccountInternal()
  delete(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() scope: BankAccountScopeQueryDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /bank-accounts/internal/${id}`);
    return this.bankAccountService.delete(id, scope);
  }
}
