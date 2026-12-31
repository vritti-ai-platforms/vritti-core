import { CreateSupplierPoEnrollmentDto } from '@commerce/supplier-po-enrollments/dto/request/create-supplier-po-enrollment.dto';
import { SetSupplierPoEnrollmentActiveDto } from '@commerce/supplier-po-enrollments/dto/request/set-supplier-po-enrollment-active.dto';
import { SetSupplierPoEnrollmentBlockedDto } from '@commerce/supplier-po-enrollments/dto/request/set-supplier-po-enrollment-blocked.dto';
import { SetSupplierSitePaymentTermDto } from '@commerce/supplier-po-enrollments/dto/request/set-supplier-site-payment-term.dto';
import { UpdateSupplierPoEnrollmentDto } from '@commerce/supplier-po-enrollments/dto/request/update-supplier-po-enrollment.dto';
import type { CreatedSupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/created-supplier-po-enrollment-response.dto';
import type { SupplierPoEnrollmentCountsResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-counts-response.dto';
import type { SupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-response.dto';
import type { SupplierPoEnrollmentTableResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-table-response.dto';
import type { SupplierSitePaymentTermResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-site-payment-term-response.dto';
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
  Put,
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
  ApiDeletePoSupplierSitePaymentTerm,
  ApiFindForTablePoSuppliers,
  ApiFindPoSupplierById,
  ApiFindPoSupplierCounts,
  ApiFindPoSupplierSitePaymentTerms,
  ApiSetPoSupplierActive,
  ApiSetPoSupplierPurchasingBlocked,
  ApiSetPoSupplierSitePaymentTerm,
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
  @RequirePermission(PO_SUPPLIERS.toggle)
  @ApiSetPoSupplierActive()
  setActive(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SetSupplierPoEnrollmentActiveDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/active`);
    return this.service.setActive(supplierId, dto.isActive);
  }

  // Sets the payment term one receiving site's orders carry when one of our own sites supplies it
  @Put(':id/site-payment-terms/:siteId')
  @RequirePermission(PO_SUPPLIERS.edit)
  @ApiSetPoSupplierSitePaymentTerm()
  setSitePaymentTerm(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('siteId', new ParseUUIDPipe()) siteId: string,
    @Body() dto: SetSupplierSitePaymentTermDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /commerce-api/po/suppliers/${supplierId}/site-payment-terms/${siteId}`);
    return this.service.setSitePaymentTerm(supplierId, siteId, dto.paymentTermId);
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

  // Returns the receiving sites with a payment term of their own for what one of our own sites supplies
  @Get(':id/site-payment-terms')
  @RequirePermission(PO_SUPPLIERS.view)
  @ApiFindPoSupplierSitePaymentTerms()
  findSitePaymentTerms(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierSitePaymentTermResponseDto[]> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/site-payment-terms`);
    return this.service.findSitePaymentTerms(supplierId, orgId);
  }

  // Removes a supplier from the purchasing organization
  @Delete(':id')
  @RequirePermission(PO_SUPPLIERS.delete)
  @ApiDeletePoSupplier()
  delete(@Param('id', new ParseUUIDPipe()) supplierId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/suppliers/${supplierId}`);
    return this.service.delete(supplierId);
  }

  // Removes a receiving site's own payment term
  @Delete(':id/site-payment-terms/:siteId')
  @RequirePermission(PO_SUPPLIERS.edit)
  @ApiDeletePoSupplierSitePaymentTerm()
  deleteSitePaymentTerm(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('siteId', new ParseUUIDPipe()) siteId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/suppliers/${supplierId}/site-payment-terms/${siteId}`);
    return this.service.deleteSitePaymentTerm(supplierId, siteId);
  }
}
