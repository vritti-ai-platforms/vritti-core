import { BulkSetSupplierItemPurchasingDataDto } from '@commerce/supplier-items/dto/request/bulk-set-supplier-item-purchasing-data.dto';
import { DeleteSupplierItemPurchasingDataDto } from '@commerce/supplier-items/dto/request/delete-supplier-item-purchasing-data.dto';
import { SetSupplierItemPurchasingDataDto } from '@commerce/supplier-items/dto/request/set-supplier-item-purchasing-data.dto';
import { type SupplierItemPurchasingDataTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-purchasing-data-table-response.dto';
import { Body, Controller, Delete, Get, Logger, Param, ParseUUIDPipe, Patch, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import { type SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId, PurchasingOrgId } from '@/security/decorators';
import {
  ApiBulkSetPoSupplierItems,
  ApiDeletePoSupplierItems,
  ApiFindPoSupplierItemsTable,
  ApiSetPoSupplierItem,
} from './docs/po-supplier-items-gateway.docs';
import { PoSupplierItemsGatewayService } from './services/po-supplier-items-gateway.service';

@ApiTags('Commerce - Purchasing Org Supplier Items')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(PO_SUPPLIERS.featureCode)
@Controller('po/suppliers')
export class PoSupplierItemsGatewayController {
  private readonly logger = new Logger(PoSupplierItemsGatewayController.name);

  constructor(private readonly service: PoSupplierItemsGatewayService) {}

  // Sets a supplier item's own lead time and minimum order, for every site or one site, replacing both
  @Put(':id/items/:itemId')
  @RequirePermission(PO_SUPPLIERS.items.edit)
  @ApiSetPoSupplierItem()
  set(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: SetSupplierItemPurchasingDataDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /commerce-api/po/suppliers/${supplierId}/items/${itemId}`);
    return this.service.set(itemId, dto);
  }

  // Sets the supplier's items' own lead time or minimum order, each at every site or one site
  @Patch(':id/items')
  @RequirePermission(PO_SUPPLIERS.items.edit)
  @ApiBulkSetPoSupplierItems()
  bulkSet(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: BulkSetSupplierItemPurchasingDataDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/items — ${dto.targets.length} selected`);
    return this.service.bulkSet(supplierId, dto);
  }

  // Returns the supplier's items with their purchasing data at the table's site, each scope a value comes from named
  @Get(':id/items/table')
  @RequirePermission(PO_SUPPLIERS.items.view)
  @ApiFindPoSupplierItemsTable()
  findTable(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
    @PurchasingOrgId() purchasingOrganizationId: string | undefined,
  ): Promise<SupplierItemPurchasingDataTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/items/table`);
    return this.service.findTable(supplierId, userId, orgId, purchasingOrganizationId);
  }

  // Removes the supplier's items' purchasing data records, each at one site or every site, so their values fall back
  @Delete(':id/items')
  @RequirePermission(PO_SUPPLIERS.items.delete)
  @ApiDeletePoSupplierItems()
  delete(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: DeleteSupplierItemPurchasingDataDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/suppliers/${supplierId}/items — ${dto.targets.length} selected`);
    return this.service.delete(supplierId, dto);
  }
}
