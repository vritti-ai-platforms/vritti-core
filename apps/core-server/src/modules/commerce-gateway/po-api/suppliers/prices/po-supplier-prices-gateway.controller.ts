import { AddSupplierItemPriceDto } from '@commerce/supplier-item-prices/dto/request/add-supplier-item-price.dto';
import { UpdateSupplierItemPriceDto } from '@commerce/supplier-item-prices/dto/request/update-supplier-item-price.dto';
import type { PriceTimelineTableResponseDto } from '@commerce/supplier-item-prices/dto/response/price-timeline-response.dto';
import type { SupplierItemPriceHistoryResponseDto } from '@commerce/supplier-item-prices/dto/response/supplier-item-price-history-response.dto';
import type { SupplierItemPriceResponseDto } from '@commerce/supplier-item-prices/dto/response/supplier-item-price-response.dto';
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
import { EnabledPermissions, RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiAddPoSupplierItemPrice,
  ApiDeletePoSupplierItemPrice,
  ApiFindPoSupplierItemPriceHistory,
  ApiFindPoSupplierItemPricesTable,
  ApiUpdatePoSupplierItemPrice,
} from './docs/po-supplier-prices-gateway.docs';
import { PoSupplierPricesGatewayService } from './services/po-supplier-prices-gateway.service';

@ApiTags('Commerce - Purchasing Org Supplier Prices')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(PO_SUPPLIERS.featureCode)
@Controller('po/suppliers')
export class PoSupplierPricesGatewayController {
  private readonly logger = new Logger(PoSupplierPricesGatewayController.name);

  constructor(private readonly service: PoSupplierPricesGatewayService) {}

  // Adds a price of the purchasing organization, for all its sites or for one of them
  @Post(':id/items/:itemId/prices')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PO_SUPPLIERS.prices.add)
  @ApiAddPoSupplierItemPrice()
  createPrice(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: AddSupplierItemPriceDto,
  ): Promise<CreateResponseDto<SupplierItemPriceResponseDto>> {
    this.logger.log(`POST /commerce-api/po/suppliers/${supplierId}/items/${itemId}/prices`);
    return this.service.createPrice(itemId, dto);
  }

  // Updates a price row; one in force changes beyond its end date only for a caller with Edit Prices in Force
  @Patch(':id/items/:itemId/prices/:priceId')
  @RequirePermission(PO_SUPPLIERS.prices.edit)
  @ApiUpdatePoSupplierItemPrice()
  updatePrice(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Param('priceId', new ParseUUIDPipe()) priceId: string,
    @Body() dto: UpdateSupplierItemPriceDto,
    @EnabledPermissions() permissions: ReadonlySet<string>,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/items/${itemId}/prices/${priceId}`);
    return this.service.updatePrice(priceId, dto, permissions.has(PO_SUPPLIERS.prices.editInForce));
  }

  // Returns the supplier's price lines at the site the table's context names, each with the price it pays there over time
  @Get(':id/prices/table')
  @RequirePermission(PO_SUPPLIERS.prices.view)
  @ApiFindPoSupplierItemPricesTable()
  getPricesTable(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @UserId() userId: string,
  ): Promise<PriceTimelineTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/prices/table`);
    return this.service.findPricesTable(supplierId, userId);
  }

  // Returns a supplier item's price windows in one currency, for all sites or at the site in the history's saved context
  @Get(':id/items/:itemId/price-history')
  @RequirePermission(PO_SUPPLIERS.prices.view)
  @ApiFindPoSupplierItemPriceHistory()
  getPriceHistory(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierItemPriceHistoryResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/items/${itemId}/price-history`);
    return this.service.findPriceHistory(supplierId, itemId, userId, orgId);
  }

  // Deletes a scheduled price row, or one in force for a caller with Delete Prices in Force
  @Delete(':id/items/:itemId/prices/:priceId')
  @RequirePermission(PO_SUPPLIERS.prices.delete)
  @ApiDeletePoSupplierItemPrice()
  deletePrice(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Param('priceId', new ParseUUIDPipe()) priceId: string,
    @EnabledPermissions() permissions: ReadonlySet<string>,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/suppliers/${supplierId}/items/${itemId}/prices/${priceId}`);
    return this.service.deletePrice(priceId, permissions.has(PO_SUPPLIERS.prices.deleteInForce));
  }
}
