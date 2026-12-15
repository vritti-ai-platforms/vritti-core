import { CreateSupplierPoEnrollmentDto } from '@commerce/supplier-po-enrollments/dto/request/create-supplier-po-enrollment.dto';
import { SetSupplierPoEnrollmentActiveDto } from '@commerce/supplier-po-enrollments/dto/request/set-supplier-po-enrollment-active.dto';
import { SetSupplierPoEnrollmentBlockedDto } from '@commerce/supplier-po-enrollments/dto/request/set-supplier-po-enrollment-blocked.dto';
import { UpdateSupplierPoEnrollmentDto } from '@commerce/supplier-po-enrollments/dto/request/update-supplier-po-enrollment.dto';
import type { CreatedSupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/created-supplier-po-enrollment-response.dto';
import type { SupplierPoEnrollmentCountsResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-counts-response.dto';
import type { SupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-response.dto';
import type { SupplierPoEnrollmentTableResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-table-response.dto';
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
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiCreatePoSupplier,
  ApiDeletePoSupplier,
  ApiFindForTablePoSuppliers,
  ApiFindPoSupplierById,
  ApiFindPoSupplierCounts,
  ApiSetPoSupplierActive,
  ApiSetPoSupplierPurchasingBlocked,
  ApiUpdatePoSupplier,
} from './docs/po-suppliers-gateway.docs';
import { PoSuppliersGatewayService } from './services/po-suppliers-gateway.service';

@ApiTags('Commerce - Purchasing Org Suppliers')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(PO_SUPPLIERS.featureCode)
@Controller('po/suppliers')
export class PoSuppliersGatewayController {
  private readonly logger = new Logger(PoSuppliersGatewayController.name);

  constructor(private readonly service: PoSuppliersGatewayService) {}

  // Enrolls a supplier in the session purchasing organization with its buying terms
  @Post(':id')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PO_SUPPLIERS.add)
  @ApiCreatePoSupplier()
  create(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: CreateSupplierPoEnrollmentDto,
    @OrgId() orgId: string,
  ): Promise<CreateResponseDto<CreatedSupplierPoEnrollmentResponseDto>> {
    this.logger.log(`POST /commerce-api/po/suppliers/${supplierId}`);
    return this.service.create(supplierId, dto, orgId);
  }

  // Replaces a supplier's buying terms in the purchasing organization
  @Patch(':id')
  @RequirePermission(PO_SUPPLIERS.edit)
  @ApiUpdatePoSupplier()
  update(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: UpdateSupplierPoEnrollmentDto,
    @OrgId() orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}`);
    return this.service.update(supplierId, dto, orgId);
  }

  // Blocks or unblocks buying from a supplier in the purchasing organization
  @Patch(':id/purchasing-block')
  @RequirePermission(PO_SUPPLIERS.purchasingBlock)
  @ApiSetPoSupplierPurchasingBlocked()
  setPurchasingBlocked(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SetSupplierPoEnrollmentBlockedDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/purchasing-block`);
    return this.service.setPurchasingBlocked(supplierId, dto.purchasingBlocked);
  }

  // Activates or deactivates a supplier in the purchasing organization
  @Patch(':id/active')
  @RequirePermission(PO_SUPPLIERS.edit)
  @ApiSetPoSupplierActive()
  setActive(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SetSupplierPoEnrollmentActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/active`);
    return this.service.setActive(supplierId, dto.isActive);
  }

  // Returns a supplier's buying terms in the purchasing organization
  @Get(':id')
  @RequirePermission(PO_SUPPLIERS.view)
  @ApiFindPoSupplierById()
  findById(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierPoEnrollmentResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}`);
    return this.service.findById(supplierId, orgId);
  }

  // Returns the suppliers enrolled in the purchasing organization, with server-stored state
  @Get('table')
  @RequirePermission(PO_SUPPLIERS.view)
  @ApiFindForTablePoSuppliers()
  findForTable(@UserId() userId: string, @OrgId() orgId: string): Promise<SupplierPoEnrollmentTableResponseDto> {
    this.logger.log('GET /commerce-api/po/suppliers/table');
    return this.service.findForTable(userId, orgId);
  }

  // Counts a supplier's items, and its prices, sourcing rules and quotations in the purchasing organization, one per tab
  @Get(':id/counts')
  @RequirePermission(PO_SUPPLIERS.view)
  @ApiFindPoSupplierCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) supplierId: string): Promise<SupplierPoEnrollmentCountsResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/counts`);
    return this.service.findCounts(supplierId);
  }

  // Removes a supplier from the purchasing organization
  @Delete(':id')
  @RequirePermission(PO_SUPPLIERS.delete)
  @ApiDeletePoSupplier()
  delete(@Param('id', new ParseUUIDPipe()) supplierId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/suppliers/${supplierId}`);
    return this.service.delete(supplierId);
  }
}
