import { AddSupplierDeliveryCostDto } from '@commerce/supplier-delivery-costs/dto/request/add-supplier-delivery-cost.dto';
import { UpdateSupplierDeliveryCostDto } from '@commerce/supplier-delivery-costs/dto/request/update-supplier-delivery-cost.dto';
import type { SupplierDeliveryCostTableResponseDto } from '@commerce/supplier-delivery-costs/dto/response/supplier-delivery-cost-response.dto';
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
import {
  ApiAddPoSupplierDeliveryCost,
  ApiDeletePoSupplierDeliveryCost,
  ApiFindPoSupplierDeliveryCostsTable,
  ApiUpdatePoSupplierDeliveryCost,
} from './docs/po-supplier-delivery-costs-gateway.docs';
import { PoSupplierDeliveryCostsGatewayService } from './services/po-supplier-delivery-costs-gateway.service';

@ApiTags('Commerce - Purchasing Org Supplier Delivery Costs')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(PO_SUPPLIERS.featureCode)
@Controller('po/suppliers')
export class PoSupplierDeliveryCostsGatewayController {
  private readonly logger = new Logger(PoSupplierDeliveryCostsGatewayController.name);

  constructor(private readonly service: PoSupplierDeliveryCostsGatewayService) {}

  // Adds a delivery cost the purchasing organization agreed with a supplier
  @Post(':id/delivery-costs')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PO_SUPPLIERS.deliveryCosts.add)
  @ApiAddPoSupplierDeliveryCost()
  create(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: AddSupplierDeliveryCostDto,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`POST /commerce-api/po/suppliers/${supplierId}/delivery-costs`);
    return this.service.create(supplierId, dto);
  }

  // Changes how a delivery cost is charged, its breaks, who is paid and when it ends
  @Patch(':id/delivery-costs/:costId')
  @RequirePermission(PO_SUPPLIERS.deliveryCosts.edit)
  @ApiUpdatePoSupplierDeliveryCost()
  update(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('costId', new ParseUUIDPipe()) costId: string,
    @Body() dto: UpdateSupplierDeliveryCostDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/delivery-costs/${costId}`);
    return this.service.update(costId, dto);
  }

  // Returns the supplier's delivery costs in the purchasing organization for the data table
  @Get(':id/delivery-costs/table')
  @RequirePermission(PO_SUPPLIERS.deliveryCosts.view)
  @ApiFindPoSupplierDeliveryCostsTable()
  getTable(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @UserId() userId: string,
  ): Promise<SupplierDeliveryCostTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/delivery-costs/table`);
    return this.service.findForTable(supplierId, userId);
  }

  // Deletes a delivery cost
  @Delete(':id/delivery-costs/:costId')
  @RequirePermission(PO_SUPPLIERS.deliveryCosts.delete)
  @ApiDeletePoSupplierDeliveryCost()
  delete(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('costId', new ParseUUIDPipe()) costId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/suppliers/${supplierId}/delivery-costs/${costId}`);
    return this.service.delete(costId);
  }
}
