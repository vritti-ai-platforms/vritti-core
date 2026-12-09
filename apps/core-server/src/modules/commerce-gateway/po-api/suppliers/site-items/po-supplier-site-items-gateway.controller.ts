import { AddPurchasingOrgSupplierSiteItemDto } from '@commerce/supplier-items/dto/request/add-purchasing-org-supplier-site-item.dto';
import { BulkSetPurchasingOrgSupplierSiteItemPreferredDto } from '@commerce/supplier-items/dto/request/bulk-set-purchasing-org-supplier-site-item-preferred.dto';
import { PurchasingDataQueryDto } from '@commerce/supplier-items/dto/request/purchasing-data-query.dto';
import { SetSupplierItemPurchasingOrgDto } from '@commerce/supplier-items/dto/request/set-supplier-item-purchasing-org.dto';
import { UpdateSupplierSiteItemDto } from '@commerce/supplier-items/dto/request/update-supplier-site-item.dto';
import { type SupplierItemPurchasingOrgResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-purchasing-org-response.dto';
import { type SupplierSiteItemResponseDto } from '@commerce/supplier-items/dto/response/supplier-site-item-response.dto';
import { type SupplierSourceListTableResponseDto } from '@commerce/supplier-items/dto/response/supplier-source-list-table-response.dto';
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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import { type CreateResponseDto, type SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiBulkSetPoSupplierSiteItemsPreferred,
  ApiCreatePoSupplierSiteItem,
  ApiDeletePoSupplierSiteItem,
  ApiFindPoSupplierItemPurchasingData,
  ApiFindPoSupplierSiteItemsTable,
  ApiSetPoSupplierItemPurchasingData,
  ApiUpdatePoSupplierSiteItem,
} from './docs/po-supplier-site-items-gateway.docs';
import { PoSupplierSiteItemsGatewayService } from './services/po-supplier-site-items-gateway.service';
@ApiTags('Commerce - Purchasing Org Supplier Site Items')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(PO_SUPPLIERS.featureCode)
@Controller('po/suppliers')
export class PoSupplierSiteItemsGatewayController {
  private readonly logger = new Logger(PoSupplierSiteItemsGatewayController.name);

  constructor(private readonly service: PoSupplierSiteItemsGatewayService) {}

  // Sets a supplier item up at a site of the purchasing organization
  @Post(':id/items/:itemId/site-items')
  @HttpCode(HttpStatus.CREATED)
  @RequirePermission(PO_SUPPLIERS.siteItems.add)
  @ApiCreatePoSupplierSiteItem()
  createSiteItem(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: AddPurchasingOrgSupplierSiteItemDto,
  ): Promise<CreateResponseDto<SupplierSiteItemResponseDto>> {
    this.logger.log(`POST /commerce-api/po/suppliers/${supplierId}/items/${itemId}/site-items`);
    return this.service.createSiteItem(itemId, dto);
  }

  // Updates a supplier item's settings at one site
  @Patch(':id/items/:itemId/site-items/:siteItemId')
  @RequirePermission(PO_SUPPLIERS.siteItems.edit)
  @ApiUpdatePoSupplierSiteItem()
  updateSiteItem(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Param('siteItemId', new ParseUUIDPipe()) siteItemId: string,
    @Body() dto: UpdateSupplierSiteItemDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/items/${itemId}/site-items/${siteItemId}`);
    return this.service.updateSiteItem(siteItemId, dto);
  }

  // Marks supplier items preferred (or not) at the chosen sites of the purchasing organization
  @Patch(':id/site-items/preferred')
  @RequirePermission(PO_SUPPLIERS.siteItems.edit)
  @ApiBulkSetPoSupplierSiteItemsPreferred()
  bulkSetPreferred(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Body() dto: BulkSetPurchasingOrgSupplierSiteItemPreferredDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/site-items/preferred`);
    return this.service.bulkSetPreferred(supplierId, dto);
  }

  // Sets a supplier item's own lead time and minimum order in the purchasing org, for every site or one site; null follows
  // what it falls back to
  @Patch(':id/items/:itemId/purchasing-data')
  @RequirePermission(PO_SUPPLIERS.items.edit)
  @ApiSetPoSupplierItemPurchasingData()
  setPurchasingData(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: SetSupplierItemPurchasingOrgDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/suppliers/${supplierId}/items/${itemId}/purchasing-data`);
    return this.service.setPurchasingData(itemId, dto);
  }

  // Returns the supplier's source list across its items, each entry named by its site with the terms in force there; the
  // table's supplierItemId context narrows it to one item
  @Get(':id/source-list/table')
  @RequirePermission(PO_SUPPLIERS.siteItems.view)
  @ApiFindPoSupplierSiteItemsTable()
  getSourceListTable(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<SupplierSourceListTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/source-list/table`);
    return this.service.findSourceListTable(supplierId, userId, orgId);
  }

  // Returns a supplier item's own lead time and minimum order in the purchasing org, for every site or the given one,
  // beside what it falls back to
  @Get(':id/items/:itemId/purchasing-data')
  @RequirePermission(PO_SUPPLIERS.items.view)
  @ApiFindPoSupplierItemPurchasingData()
  findPurchasingData(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Query() query: PurchasingDataQueryDto,
  ): Promise<SupplierItemPurchasingOrgResponseDto> {
    this.logger.log(`GET /commerce-api/po/suppliers/${supplierId}/items/${itemId}/purchasing-data`);
    return this.service.findPurchasingData(itemId, query.siteId);
  }

  // Removes a supplier item from a site
  @Delete(':id/items/:itemId/site-items/:siteItemId')
  @RequirePermission(PO_SUPPLIERS.siteItems.delete)
  @ApiDeletePoSupplierSiteItem()
  deleteSiteItem(
    @Param('id', new ParseUUIDPipe()) supplierId: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Param('siteItemId', new ParseUUIDPipe()) siteItemId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/suppliers/${supplierId}/items/${itemId}/site-items/${siteItemId}`);
    return this.service.deleteSiteItem(siteItemId);
  }
}
