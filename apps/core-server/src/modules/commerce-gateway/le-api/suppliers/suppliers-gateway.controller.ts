import { CreateSupplierLeEnrollmentDto } from '@commerce/supplier-le-enrollments/dto/request/create-supplier-le-enrollment.dto';
import { SetSupplierLeEnrollmentActiveDto } from '@commerce/supplier-le-enrollments/dto/request/set-supplier-le-enrollment-active.dto';
import { SetSupplierLeEnrollmentPaymentBlockedDto } from '@commerce/supplier-le-enrollments/dto/request/set-supplier-le-enrollment-payment-blocked.dto';
import { SetSupplierLeEnrollmentPostingBlockedDto } from '@commerce/supplier-le-enrollments/dto/request/set-supplier-le-enrollment-posting-blocked.dto';
import { UpdateSupplierLeEnrollmentDto } from '@commerce/supplier-le-enrollments/dto/request/update-supplier-le-enrollment.dto';
import type { CreatedSupplierLeEnrollmentResponseDto } from '@commerce/supplier-le-enrollments/dto/response/created-supplier-le-enrollment-response.dto';
import type { SupplierLeEnrollmentResponseDto } from '@commerce/supplier-le-enrollments/dto/response/supplier-le-enrollment-response.dto';
import type { SupplierLeEnrollmentTableResponseDto } from '@commerce/supplier-le-enrollments/dto/response/supplier-le-enrollment-table-response.dto';
import type { SupplierPoEnrollmentResponseDto } from '@commerce/supplier-po-enrollments/dto/response/supplier-po-enrollment-response.dto';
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
  ApiFindLeSupplierPoEnrollments,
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

  // Enrolls a supplier of the organization to the legal entity
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(LE_SUPPLIERS.add)
  @ApiCreateLeSupplier()
  create(
    @Body() dto: CreateSupplierLeEnrollmentDto,
  ): Promise<CreateResponseDto<CreatedSupplierLeEnrollmentResponseDto>> {
    this.logger.log('POST /commerce-api/le/suppliers');
    return this.suppliersGatewayService.create(dto);
  }

  // Updates a supplier's legal-entity data
  @Patch(':id')
  @RequirePermission(LE_SUPPLIERS.edit)
  @ApiUpdateLeSupplier()
  update(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: UpdateSupplierLeEnrollmentDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/le/suppliers/${supplierId}`);
    return this.suppliersGatewayService.update(supplierId, dto);
  }

  // Activates or deactivates a supplier in the legal entity
  @Patch(':id/active')
  @RequirePermission(LE_SUPPLIERS.toggle)
  @ApiSetLeSupplierActive()
  setActive(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: SetSupplierLeEnrollmentActiveDto,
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
    @Body() dto: SetSupplierLeEnrollmentPaymentBlockedDto,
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
    @Body() dto: SetSupplierLeEnrollmentPostingBlockedDto,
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
  ): Promise<SupplierLeEnrollmentResponseDto> {
    this.logger.log(`GET /commerce-api/le/suppliers/${supplierId}`);
    return this.suppliersGatewayService.findById(supplierId, orgId);
  }

  // Returns the suppliers enrolled in the legal entity, with server-stored state
  @Get('table')
  @RequirePermission(LE_SUPPLIERS.view)
  @ApiFindLeSuppliersTable()
  getTable(@UserId() userId: string, @OrgId() orgId: string): Promise<SupplierLeEnrollmentTableResponseDto> {
    this.logger.log('GET /commerce-api/le/suppliers/table');
    return this.suppliersGatewayService.findForTable(userId, orgId);
  }
  // Returns the supplier's buying terms in each purchasing org serving the legal entity, read-only
  @Get(':id/po-enrollments')
  @RequirePermission(LE_SUPPLIERS.view)
  @ApiFindLeSupplierPoEnrollments()
  findPurchasingOrgs(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierPoEnrollmentResponseDto[]> {
    this.logger.log(`GET /commerce-api/le/suppliers/${supplierId}/po-enrollments`);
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
