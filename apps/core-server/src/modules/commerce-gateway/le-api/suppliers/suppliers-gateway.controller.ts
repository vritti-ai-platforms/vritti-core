import { CreateSupplierLegalEntityDto } from '@commerce/supplier-legal-entities/dto/request/create-supplier-legal-entity.dto';
import { SetSupplierLegalEntityActiveDto } from '@commerce/supplier-legal-entities/dto/request/set-supplier-legal-entity-active.dto';
import { SetSupplierLegalEntityPaymentBlockedDto } from '@commerce/supplier-legal-entities/dto/request/set-supplier-legal-entity-payment-blocked.dto';
import { SetSupplierLegalEntityPostingBlockedDto } from '@commerce/supplier-legal-entities/dto/request/set-supplier-legal-entity-posting-blocked.dto';
import { UpdateSupplierLegalEntityDto } from '@commerce/supplier-legal-entities/dto/request/update-supplier-legal-entity.dto';
import type { CreatedSupplierLegalEntityResponseDto } from '@commerce/supplier-legal-entities/dto/response/created-supplier-legal-entity-response.dto';
import type { SupplierLegalEntityResponseDto } from '@commerce/supplier-legal-entities/dto/response/supplier-legal-entity-response.dto';
import type { SupplierLegalEntityTableResponseDto } from '@commerce/supplier-legal-entities/dto/response/supplier-legal-entity-table-response.dto';
import type { SupplierPurchasingOrgResponseDto } from '@commerce/supplier-purchasing-orgs/dto/response/supplier-purchasing-org-response.dto';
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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { LE_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCreateLeSupplier,
  ApiDeleteLeSupplier,
  ApiFindLeSupplierById,
  ApiFindLeSupplierPurchasingOrgs,
  ApiFindLeSuppliersTable,
  ApiSetLeSupplierActive,
  ApiSetLeSupplierPaymentBlocked,
  ApiSetLeSupplierPostingBlocked,
  ApiUpdateLeSupplier,
} from './docs/suppliers-gateway.docs';
import { SuppliersGatewayService } from './services/suppliers-gateway.service';

@ApiTags('Commerce - Suppliers')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(LE_SUPPLIERS.featureCode)
@Controller('le/suppliers')
export class SuppliersGatewayController {
  private readonly logger = new Logger(SuppliersGatewayController.name);

  constructor(private readonly suppliersGatewayService: SuppliersGatewayService) {}

  // Extends a supplier of the organization to the legal entity
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_SUPPLIERS.add)
  @ApiCreateLeSupplier()
  create(@Body() dto: CreateSupplierLegalEntityDto): Promise<CreateResponseDto<CreatedSupplierLegalEntityResponseDto>> {
    this.logger.log('POST /commerce-api/le/suppliers');
    return this.suppliersGatewayService.create(dto);
  }

  // Updates a supplier's legal-entity data
  @Patch(':id')
  @RequirePermission(LE_SUPPLIERS.edit)
  @ApiUpdateLeSupplier()
  update(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: UpdateSupplierLegalEntityDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/suppliers/${supplierId}`);
    return this.suppliersGatewayService.update(supplierId, dto);
  }

  // Activates or deactivates a supplier in the legal entity
  @Patch(':id/active')
  @RequirePermission(LE_SUPPLIERS.edit)
  @ApiSetLeSupplierActive()
  setActive(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SetSupplierLegalEntityActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/suppliers/${supplierId}/active`);
    return this.suppliersGatewayService.setActive(supplierId, dto.isActive);
  }

  // Holds or releases payments to a supplier from the legal entity
  @Patch(':id/payment-block')
  @RequirePermission(LE_SUPPLIERS.paymentBlock)
  @ApiSetLeSupplierPaymentBlocked()
  setPaymentBlocked(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SetSupplierLegalEntityPaymentBlockedDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/suppliers/${supplierId}/payment-block`);
    return this.suppliersGatewayService.setPaymentBlocked(supplierId, dto.paymentBlocked);
  }

  // Blocks or unblocks posting a supplier's invoices and payments in the legal entity
  @Patch(':id/posting-block')
  @RequirePermission(LE_SUPPLIERS.postingBlock)
  @ApiSetLeSupplierPostingBlocked()
  setPostingBlocked(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SetSupplierLegalEntityPostingBlockedDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/suppliers/${supplierId}/posting-block`);
    return this.suppliersGatewayService.setPostingBlocked(supplierId, dto.postingBlocked);
  }

  // Returns a supplier's legal-entity data
  @Get(':id')
  @RequirePermission(LE_SUPPLIERS.view)
  @ApiFindLeSupplierById()
  findById(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierLegalEntityResponseDto> {
    this.logger.log(`GET /commerce-api/le/suppliers/${supplierId}`);
    return this.suppliersGatewayService.findById(supplierId, orgId);
  }

  // Returns the suppliers extended to the legal entity, with server-stored state
  @Get('table')
  @RequirePermission(LE_SUPPLIERS.view)
  @ApiFindLeSuppliersTable()
  getTable(@UserId() userId: string, @OrgId() orgId: string): Promise<SupplierLegalEntityTableResponseDto> {
    this.logger.log('GET /commerce-api/le/suppliers/table');
    return this.suppliersGatewayService.findForTable(userId, orgId);
  }
  // Returns the supplier's buying terms in each purchasing org serving the legal entity, read-only
  @Get(':id/purchasing-orgs')
  @RequirePermission(LE_SUPPLIERS.view)
  @ApiFindLeSupplierPurchasingOrgs()
  findPurchasingOrgs(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierPurchasingOrgResponseDto[]> {
    this.logger.log(`GET /commerce-api/le/suppliers/${supplierId}/purchasing-orgs`);
    return this.suppliersGatewayService.findPurchasingOrgs(supplierId, orgId);
  }

  // Removes a supplier from the legal entity
  @Delete(':id')
  @RequirePermission(LE_SUPPLIERS.delete)
  @ApiDeleteLeSupplier()
  delete(@Param('id', new ParseUUIDPipe()) supplierId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/le/suppliers/${supplierId}`);
    return this.suppliersGatewayService.delete(supplierId);
  }
}
