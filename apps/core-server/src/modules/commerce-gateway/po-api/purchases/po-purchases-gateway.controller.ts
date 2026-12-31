import { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { PurchasingGroupChoiceDto } from '@commerce/inventory-item-sites/dto/request/purchasing-group-choice.dto';
import { SetSourcingRulesRequiredDto } from '@commerce/inventory-item-sites/dto/request/set-sourcing-rules-required.dto';
import { type ItemSiteSourcingTableResponseDto } from '@commerce/inventory-item-sites/dto/response/item-site-sourcing-table-response.dto';
import { InventoryItemSiteParamsDto } from '@commerce/inventory-items/dto/request/inventory-item-site-params.dto';
import { BulkCreatePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-create-purchase-items.dto';
import { BulkDeletePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-delete-purchase-items.dto';
import { BulkSetPurchaseItemsDefaultOrderDateDto } from '@commerce/purchases/dto/request/bulk-set-purchase-items-default-order-date.dto';
import { BulkSetPurchaseItemsNeededByDto } from '@commerce/purchases/dto/request/bulk-set-purchase-items-needed-by.dto';
import { CancelPurchaseDto } from '@commerce/purchases/dto/request/cancel-purchase.dto';
import { ChangePurchaseMinQuotationsDto } from '@commerce/purchases/dto/request/change-purchase-min-quotations.dto';
import { ChangePurchaseNotesDto } from '@commerce/purchases/dto/request/change-purchase-notes.dto';
import { ClosePurchaseDto } from '@commerce/purchases/dto/request/close-purchase.dto';
import { CreatePurchaseDto } from '@commerce/purchases/dto/request/create-purchase.dto';
import { CreatePurchaseAllocationDto } from '@commerce/purchases/dto/request/create-purchase-allocation.dto';
import { CreatePurchaseAllocationsFromPreferredDto } from '@commerce/purchases/dto/request/create-purchase-allocations-from-preferred.dto';
import { CreatePurchaseAllocationsFromQuotationDto } from '@commerce/purchases/dto/request/create-purchase-allocations-from-quotation.dto';
import { CreatePurchaseItemDto } from '@commerce/purchases/dto/request/create-purchase-item.dto';
import { DisablePurchaseQuotationsDto } from '@commerce/purchases/dto/request/disable-purchase-quotations.dto';
import { EnablePurchaseQuotationsDto } from '@commerce/purchases/dto/request/enable-purchase-quotations.dto';
import { OrderPurchaseAllocationsDto } from '@commerce/purchases/dto/request/order-purchase-allocations.dto';
import { PurchaseAllocationIdsDto } from '@commerce/purchases/dto/request/purchase-allocation-ids.dto';
import { PurchaseItemIdsDto } from '@commerce/purchases/dto/request/purchase-item-ids.dto';
import { PurchaseItemOrderMultiplesQueryDto } from '@commerce/purchases/dto/request/purchase-item-order-multiples-query.dto';
import { RejectPurchaseDto } from '@commerce/purchases/dto/request/reject-purchase.dto';
import { ReleaseListedPurchaseItemsDto } from '@commerce/purchases/dto/request/release-listed-purchase-items.dto';
import { ReleasePurchaseAllocationsDto } from '@commerce/purchases/dto/request/release-purchase-allocations.dto';
import { ReleasePurchaseItemsDto } from '@commerce/purchases/dto/request/release-purchase-items.dto';
import { RequestPurchaseQuotationDto } from '@commerce/purchases/dto/request/request-purchase-quotation.dto';
import { UpdatePurchaseAllocationDto } from '@commerce/purchases/dto/request/update-purchase-allocation.dto';
import { UpdatePurchaseItemDto } from '@commerce/purchases/dto/request/update-purchase-item.dto';
import { UpdatePurchaseSettingsDto } from '@commerce/purchases/dto/request/update-purchase-settings.dto';
import { type CreatedPurchaseAllocationResponseDto } from '@commerce/purchases/dto/response/created-purchase-allocation-response.dto';
import { type CreatedPurchaseItemResponseDto } from '@commerce/purchases/dto/response/created-purchase-item-response.dto';
import { type CreatedPurchaseItemsResponseDto } from '@commerce/purchases/dto/response/created-purchase-items-response.dto';
import { type CreatedPurchaseResponseDto } from '@commerce/purchases/dto/response/created-purchase-response.dto';
import {
  type PurchaseActionsResponseDto,
  type PurchaseCountsResponseDto,
  type PurchaseProgressSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-detail-response.dto';
import { type PurchaseItemCandidateTableResponseDto } from '@commerce/purchases/dto/response/purchase-item-candidate-table-response.dto';
import { type PurchaseItemListTableResponseDto } from '@commerce/purchases/dto/response/purchase-item-list-response.dto';
import { type PurchaseItemOrderMultipleResponseDto } from '@commerce/purchases/dto/response/purchase-item-order-multiple-response.dto';
import {
  type PurchaseItemComparisonTableResponseDto,
  type PurchaseItemFacetsResponseDto,
  type PurchaseItemTableResponseDto,
} from '@commerce/purchases/dto/response/purchase-item-table-response.dto';
import {
  type PurchaseItemAllocationTableResponseDto,
  type PurchaseItemCountsResponseDto,
  type PurchaseItemDocumentTableResponseDto,
  type PurchaseItemProgressResponseDto,
  type PurchaseItemQuoteTableResponseDto,
  type PurchaseItemSiteStockResponseDto,
  type PurchaseItemViewResponseDto,
} from '@commerce/purchases/dto/response/purchase-item-view-response.dto';
import { type PurchaseQuotationTableResponseDto } from '@commerce/purchases/dto/response/purchase-quotation-response.dto';
import { type PurchaseReleasePreviewResponseDto } from '@commerce/purchases/dto/response/purchase-release-preview-response.dto';
import { type PurchaseResponseDto } from '@commerce/purchases/dto/response/purchase-response.dto';
import { type PurchaseSettingsRowResponseDto } from '@commerce/purchases/dto/response/purchase-settings-response.dto';
import {
  type PurchaseSupplierDocumentsResponseDto,
  type PurchaseSupplierSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-supplier-response.dto';
import { type PurchaseTableResponseDto } from '@commerce/purchases/dto/response/purchase-table-response.dto';
import { type RequestedPurchaseQuotationResponseDto } from '@commerce/purchases/dto/response/requested-purchase-quotation-response.dto';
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
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiApprove,
  ApiBulkCreateItems,
  ApiBulkDeleteItems,
  ApiBulkSetItemsDefaultOrderDate,
  ApiBulkSetItemsNeededBy,
  ApiCancel,
  ApiChangeMinQuotations,
  ApiChangeNotes,
  ApiClose,
  ApiCreate,
  ApiCreateAllocation,
  ApiCreateAllocationsFromPreferred,
  ApiCreateAllocationsFromQuotation,
  ApiCreateItem,
  ApiDelete,
  ApiDeleteAllocation,
  ApiDeleteItem,
  ApiDisableQuotations,
  ApiEnableQuotations,
  ApiFindActions,
  ApiFindActivities,
  ApiFindActivityCalendar,
  ApiFindAllocationReleasePreview,
  ApiFindById,
  ApiFindCounts,
  ApiFindDocuments,
  ApiFindItemById,
  ApiFindItemCounts,
  ApiFindItemFacets,
  ApiFindItemOrderMultiples,
  ApiFindItemProgress,
  ApiFindItemSiteStock,
  ApiFindProgress,
  ApiFindReleasePreview,
  ApiFindSettings,
  ApiFindSuppliers,
  ApiGetItemAllocationsTable,
  ApiGetItemCandidatesTable,
  ApiGetItemComparisonTable,
  ApiGetItemDocumentsTable,
  ApiGetItemListTable,
  ApiGetItemQuotesTable,
  ApiGetItemSourcingTable,
  ApiGetItemsTable,
  ApiGetQuotationsTable,
  ApiGetTable,
  ApiOrderListedItems,
  ApiReject,
  ApiReleaseAllocations,
  ApiReleaseItems,
  ApiReleaseListedItems,
  ApiRequestQuotation,
  ApiSetItemPurchasingGroup,
  ApiSetItemPurchasingGroupOnAllSites,
  ApiSetItemSourcingRulesRequired,
  ApiSubmit,
  ApiUnreleaseAllocations,
  ApiUnreleaseItems,
  ApiUpdateAllocation,
  ApiUpdateItem,
  ApiUpdateSettings,
  ApiWithdraw,
} from './docs/po-purchases-gateway.docs';
import { PoPurchasesGatewayService } from './services/po-purchases-gateway.service';
@ApiTags('Commerce - Purchasing Org Purchases')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(PO_PURCHASES.featureCode)
@Controller('po/purchases')
export class PoPurchasesGatewayController {
  private readonly logger = new Logger(PoPurchasesGatewayController.name);

  constructor(private readonly service: PoPurchasesGatewayService) {}

  // Creates a purchase in the purchasing organization
  @Post()
  @RequirePermission(PO_PURCHASES.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreate()
  create(@Body() dto: CreatePurchaseDto): Promise<CreateResponseDto<CreatedPurchaseResponseDto>> {
    this.logger.log('POST /commerce-api/po/purchases');
    return this.service.create(dto);
  }

  // Adds an item for one of the purchasing organization's sites to a purchase
  @Post(':id/items')
  @RequirePermission(PO_PURCHASES.edit)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateItem()
  createItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreatePurchaseItemDto,
  ): Promise<CreateResponseDto<CreatedPurchaseItemResponseDto>> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/items`);
    return this.service.createItem(id, dto);
  }

  // Adds many items for one site to a purchase at once, each a new line
  @Post(':id/items/bulk')
  @RequirePermission(PO_PURCHASES.edit)
  @HttpCode(HttpStatus.CREATED)
  @ApiBulkCreateItems()
  bulkCreateItems(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: BulkCreatePurchaseItemsDto,
  ): Promise<CreateResponseDto<CreatedPurchaseItemsResponseDto>> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/items/bulk`);
    return this.service.bulkCreateItems(id, dto);
  }

  // Requests a draft quotation from a supplier for a purchase's items
  @Post(':id/quotations')
  @RequirePermission(PO_PURCHASES.quotations.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiRequestQuotation()
  requestQuotation(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RequestPurchaseQuotationDto,
  ): Promise<CreateResponseDto<RequestedPurchaseQuotationResponseDto>> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/quotations`);
    return this.service.requestQuotation(id, dto);
  }

  // Allocates part of an item to a supplier
  @Post(':id/allocations')
  @RequirePermission(PO_PURCHASES.allocate)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateAllocation()
  createAllocation(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreatePurchaseAllocationDto,
    @OrgId() orgId: string,
  ): Promise<CreateResponseDto<CreatedPurchaseAllocationResponseDto>> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/allocations`);
    return this.service.createAllocation(id, dto, orgId);
  }

  // Allocates items from posted quotation lines
  @Post(':id/allocations/from-quotation')
  @RequirePermission(PO_PURCHASES.allocate)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateAllocationsFromQuotation()
  createAllocationsFromQuotation(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreatePurchaseAllocationsFromQuotationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/allocations/from-quotation`);
    return this.service.createAllocationsFromQuotation(id, dto);
  }

  // Allocates items to their sites' preferred suppliers
  @Post(':id/allocations/preferred')
  @RequirePermission(PO_PURCHASES.allocate)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateAllocationsFromPreferred()
  createAllocationsFromPreferred(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreatePurchaseAllocationsFromPreferredDto,
    @OrgId() orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `POST /commerce-api/po/purchases/${id}/allocations/preferred — ${dto.purchaseItemIds.length} selected`,
    );
    return this.service.createAllocationsFromPreferred(id, dto, orgId);
  }

  // Changes an item of a purchase
  @Patch(':id/items/:itemId')
  @RequirePermission(PO_PURCHASES.edit)
  @ApiUpdateItem()
  updateItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: UpdatePurchaseItemDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/purchases/${id}/items/${itemId}`);
    return this.service.updateItem(id, itemId, dto);
  }

  // Changes an allocation of a purchase
  @Patch(':id/allocations/:allocationId')
  @RequirePermission(PO_PURCHASES.allocate)
  @ApiUpdateAllocation()
  updateAllocation(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('allocationId', new ParseUUIDPipe()) allocationId: string,
    @Body() dto: UpdatePurchaseAllocationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/purchases/${id}/allocations/${allocationId}`);
    return this.service.updateAllocation(id, allocationId, dto);
  }

  // Sets or clears the default order date of many of a purchase's items at once
  @Patch(':id/items/default-order-date')
  @RequirePermission(PO_PURCHASES.edit)
  @ApiBulkSetItemsDefaultOrderDate()
  bulkSetItemsDefaultOrderDate(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: BulkSetPurchaseItemsDefaultOrderDateDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `PATCH /commerce-api/po/purchases/${id}/items/default-order-date — ${dto.purchaseItemIds.length} selected`,
    );
    return this.service.bulkSetItemsDefaultOrderDate(id, dto);
  }

  // Sets or clears the needed-by date of many of a purchase's items at once
  @Patch(':id/items/needed-by')
  @RequirePermission(PO_PURCHASES.edit)
  @ApiBulkSetItemsNeededBy()
  bulkSetItemsNeededBy(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: BulkSetPurchaseItemsNeededByDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/purchases/${id}/items/needed-by — ${dto.purchaseItemIds.length} selected`);
    return this.service.bulkSetItemsNeededBy(id, dto);
  }

  // Changes an open purchase's notes
  @Patch(':id/notes')
  @RequirePermission(PO_PURCHASES.edit)
  @ApiChangeNotes()
  changeNotes(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ChangePurchaseNotesDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/purchases/${id}/notes`);
    return this.service.changeNotes(id, dto);
  }

  // Requires quotations on a purchase none of whose items is released yet
  @Post(':id/quotations/enable')
  @RequirePermission(PO_PURCHASES.quotations.edit)
  @HttpCode(HttpStatus.OK)
  @ApiEnableQuotations()
  enableQuotations(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: EnablePurchaseQuotationsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/quotations/enable`);
    return this.service.enableQuotations(id, dto);
  }

  // Stops requiring quotations on an open purchase, with why
  @Post(':id/quotations/disable')
  @RequirePermission(PO_PURCHASES.quotations.edit)
  @HttpCode(HttpStatus.OK)
  @ApiDisableQuotations()
  disableQuotations(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: DisablePurchaseQuotationsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/quotations/disable`);
    return this.service.disableQuotations(id, dto);
  }

  // Changes how many posted quotations each item needs before it is released
  @Patch(':id/quotations/minimum')
  @RequirePermission(PO_PURCHASES.quotations.edit)
  @ApiChangeMinQuotations()
  changeMinQuotations(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ChangePurchaseMinQuotationsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/purchases/${id}/quotations/minimum`);
    return this.service.changeMinQuotations(id, dto);
  }

  // Cancels a purchase with a reason
  @Post(':id/cancel')
  @RequirePermission(PO_PURCHASES.cancel)
  @HttpCode(HttpStatus.OK)
  @ApiCancel()
  cancel(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: CancelPurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/cancel`);
    return this.service.cancel(id, dto);
  }

  // Sends a draft or rejected purchase of the purchasing organization's own for approval
  @Post(':id/submit')
  @RequirePermission(PO_PURCHASES.edit)
  @HttpCode(HttpStatus.OK)
  @ApiSubmit()
  submit(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/submit`);
    return this.service.submit(id);
  }

  // Takes a submitted purchase of the purchasing organization's own back to a draft
  @Post(':id/withdraw')
  @RequirePermission(PO_PURCHASES.edit)
  @HttpCode(HttpStatus.OK)
  @ApiWithdraw()
  withdraw(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/withdraw`);
    return this.service.withdraw(id);
  }

  // Approves a purchase, submitted or not; it is fixed for whoever raised it from then on and bought from here
  @Post(':id/approve')
  @RequirePermission(PO_PURCHASES.approve)
  @HttpCode(HttpStatus.OK)
  @ApiApprove()
  approve(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/approve`);
    return this.service.approve(id);
  }

  // Sends a submitted purchase back to whoever raised it with a reason
  @Post(':id/reject')
  @RequirePermission(PO_PURCHASES.approve)
  @HttpCode(HttpStatus.OK)
  @ApiReject()
  reject(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: RejectPurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/reject`);
    return this.service.reject(id, dto);
  }

  // Closes a purchase for receiving: what is still open on its POs comes off them and nothing more is expected
  @Post(':id/close')
  @RequirePermission(PO_PURCHASES.close)
  @HttpCode(HttpStatus.OK)
  @ApiClose()
  close(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: ClosePurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/close`);
    return this.service.close(id, dto);
  }

  // Releases fully allocated items for ordering, joining their suppliers' open draft POs
  @Post(':id/items/release')
  @RequirePermission(PO_PURCHASES.release)
  @HttpCode(HttpStatus.OK)
  @ApiReleaseItems()
  releaseItems(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReleasePurchaseItemsDto,
    @OrgId() orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/items/release — ${dto.itemIds.length} selected`);
    return this.service.releaseItems(id, dto, orgId);
  }

  // Takes released items back to allocating while nothing of them is past a draft PO
  @Post(':id/items/unrelease')
  @RequirePermission(PO_PURCHASES.release)
  @HttpCode(HttpStatus.OK)
  @ApiUnreleaseItems()
  unreleaseItems(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PurchaseItemIdsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/items/unrelease — ${dto.itemIds.length} selected`);
    return this.service.unreleaseItems(id, dto);
  }

  // Releases allocations on their own for ordering, each joining its supplier's open draft PO at its item's site
  @Post(':id/allocations/release')
  @RequirePermission(PO_PURCHASES.release)
  @HttpCode(HttpStatus.OK)
  @ApiReleaseAllocations()
  releaseAllocations(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ReleasePurchaseAllocationsDto,
    @OrgId() orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/allocations/release — ${dto.allocationIds.length} selected`);
    return this.service.releaseAllocations(id, dto, orgId);
  }

  // Takes released allocations back to allocating while nothing of them is past a draft PO
  @Post(':id/allocations/unrelease')
  @RequirePermission(PO_PURCHASES.release)
  @HttpCode(HttpStatus.OK)
  @ApiUnreleaseAllocations()
  unreleaseAllocations(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PurchaseAllocationIdsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `POST /commerce-api/po/purchases/${id}/allocations/unrelease — ${dto.allocationIds.length} selected`,
    );
    return this.service.unreleaseAllocations(id, dto);
  }

  // Releases items across the purchasing organization's Open purchases from the item list, each purchase's as one release
  @Post('items/release')
  @RequirePermission(PO_PURCHASES.release)
  @HttpCode(HttpStatus.OK)
  @ApiReleaseListedItems()
  releaseListedItems(@Body() dto: ReleaseListedPurchaseItemsDto, @OrgId() orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/items/release — ${dto.purchaseItemIds.length} selected`);
    return this.service.releaseListedItems(dto, orgId);
  }

  // Puts released allocations picked on the item list onto their suppliers' open draft POs
  @Post('items/order')
  @RequirePermission(PO_PURCHASES.release)
  @HttpCode(HttpStatus.OK)
  @ApiOrderListedItems()
  orderListedItems(@Body() dto: OrderPurchaseAllocationsDto, @OrgId() orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/items/order — ${dto.allocationIds.length} selected`);
    return this.service.orderListedItems(dto, orgId);
  }

  // Sets the purchasing rules of one of the purchasing organization's sites
  @Patch('settings/:siteId')
  @RequirePermission(PO_PURCHASES.siteRules.edit)
  @ApiUpdateSettings()
  updateSettings(
    @Param('siteId', new ParseUUIDPipe()) siteId: string,
    @Body() dto: UpdatePurchaseSettingsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/purchases/settings/${siteId}`);
    return this.service.updateSettings(siteId, dto);
  }

  // Ties buying an item at one of the purchasing organization's sites to its sourcing rules there, or frees it
  @Patch('settings/items/:id/sites/:siteId/sourcing-rules-required')
  @RequirePermission(PO_PURCHASES.siteRules.edit)
  @ApiSetItemSourcingRulesRequired()
  setItemSourcingRulesRequired(
    @Param() { id, siteId }: InventoryItemSiteParamsDto,
    @Body() dto: SetSourcingRulesRequiredDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/purchases/settings/items/${id}/sites/${siteId}/sourcing-rules-required`);
    return this.service.setItemSourcingRulesRequired(id, siteId, dto);
  }

  // Sets the purchasing group that buys an item for one of the purchasing organization's sites
  @Patch('settings/items/:id/sites/:siteId/purchasing-group')
  @RequirePermission(PO_PURCHASES.siteRules.edit)
  @ApiSetItemPurchasingGroup()
  setItemPurchasingGroup(
    @Param() { id, siteId }: InventoryItemSiteParamsDto,
    @Body() dto: PurchasingGroupChoiceDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/purchases/settings/items/${id}/sites/${siteId}/purchasing-group`);
    return this.service.setItemPurchasingGroup(id, siteId, dto);
  }

  // Sets one purchasing group on an item at every site of the purchasing organization that carries it
  @Patch('settings/items/:id/purchasing-group')
  @RequirePermission(PO_PURCHASES.siteRules.edit)
  @ApiSetItemPurchasingGroupOnAllSites()
  setItemPurchasingGroupOnAllSites(
    @Param('id', new ParseUUIDPipe({ version: '7' })) id: string,
    @Body() dto: PurchasingGroupChoiceDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/po/purchases/settings/items/${id}/purchasing-group`);
    return this.service.setItemPurchasingGroupOnAllSites(id, dto);
  }

  // Returns one purchase, the site that raised it named
  @Get(':id')
  @RequirePermission(PO_PURCHASES.view)
  @ApiFindById()
  findById(@Param('id', new ParseUUIDPipe()) id: string, @OrgId() orgId: string): Promise<PurchaseResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}`);
    return this.service.findById(id, orgId);
  }

  // Returns one purchase item as its own page shows it, its site named
  @Get(':id/items/:itemId')
  @RequirePermission(PO_PURCHASES.view)
  @ApiFindItemById()
  findItemById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @OrgId() orgId: string,
  ): Promise<PurchaseItemViewResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/items/${itemId}`);
    return this.service.findItemById(id, itemId, orgId);
  }

  // Returns the purchasing organization's purchases for the data table, each one a site raised naming that site
  @Get('table')
  @RequirePermission(PO_PURCHASES.view)
  @ApiGetTable()
  getTable(@UserId() userId: string, @OrgId() orgId: string): Promise<PurchaseTableResponseDto> {
    this.logger.log('GET /commerce-api/po/purchases/table');
    return this.service.findForTable(userId, orgId);
  }

  // Returns one page of the item list: every allocation of the items on the purchasing organization's Open purchases, an
  // item without one as its own row
  @Get('items/table')
  @RequirePermission(PO_PURCHASES.view)
  @ApiGetItemListTable()
  getItemListTable(@UserId() userId: string, @OrgId() orgId: string): Promise<PurchaseItemListTableResponseDto> {
    this.logger.log('GET /commerce-api/po/purchases/items/table');
    return this.service.findItemListTable(userId, orgId);
  }

  // Returns one page of the items the purchasing organization's sites carry, each with how its site sources it
  @Get('settings/items/table')
  @RequirePermission(PO_PURCHASES.siteRules.view)
  @ApiGetItemSourcingTable()
  getItemSourcingTable(@UserId() userId: string, @OrgId() orgId: string): Promise<ItemSiteSourcingTableResponseDto> {
    this.logger.log('GET /commerce-api/po/purchases/settings/items/table');
    return this.service.findItemSourcingTable(userId, orgId);
  }

  // Returns one page of a purchase's items with how far each has got
  @Get(':id/items/table')
  @RequirePermission(PO_PURCHASES.view)
  @ApiGetItemsTable()
  getItemsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<PurchaseItemTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/items/table`);
    return this.service.findItemsTable(id, userId, orgId);
  }

  // Returns one page of the items the site in the saved table context carries that the purchase does not hold for it yet
  @Get(':id/items/candidates/table')
  @RequirePermission(PO_PURCHASES.view)
  @ApiGetItemCandidatesTable()
  getItemCandidatesTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PurchaseItemCandidateTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/items/candidates/table`);
    return this.service.findItemCandidatesTable(id, userId);
  }

  // Returns one page of a purchase's items with the quotation lines that quote each
  @Get(':id/items/comparison')
  @RequirePermission(PO_PURCHASES.quotations.view)
  @ApiGetItemComparisonTable()
  getItemComparisonTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<PurchaseItemComparisonTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/items/comparison`);
    return this.service.findItemComparisonTable(id, userId, orgId);
  }

  // Returns one page of a purchase item's allocations
  @Get(':id/items/:itemId/allocations/table')
  @RequirePermission(PO_PURCHASES.view)
  @ApiGetItemAllocationsTable()
  getItemAllocationsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<PurchaseItemAllocationTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/items/${itemId}/allocations/table`);
    return this.service.findItemAllocationsTable(id, itemId, userId, orgId);
  }

  // Returns one page of the quotation lines quoting a purchase item
  @Get(':id/items/:itemId/quotes/table')
  @RequirePermission(PO_PURCHASES.quotations.view)
  @ApiGetItemQuotesTable()
  getItemQuotesTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @UserId() userId: string,
  ): Promise<PurchaseItemQuoteTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/items/${itemId}/quotes/table`);
    return this.service.findItemQuotesTable(id, itemId, userId);
  }

  // Returns one page of the document lines that move a purchase item
  @Get(':id/items/:itemId/documents/table')
  @RequirePermission(PO_PURCHASES.view)
  @ApiGetItemDocumentsTable()
  getItemDocumentsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @UserId() userId: string,
  ): Promise<PurchaseItemDocumentTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/items/${itemId}/documents/table`);
    return this.service.findItemDocumentsTable(id, itemId, userId);
  }

  // Returns one page of the quotations linked to a purchase
  @Get(':id/quotations/table')
  @RequirePermission(PO_PURCHASES.quotations.view)
  @ApiGetQuotationsTable()
  getQuotationsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<PurchaseQuotationTableResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/quotations/table`);
    return this.service.findQuotationsTable(id, userId, orgId);
  }

  // Counts a purchase's item lines, the suppliers its items are allocated to and its requested quotations
  @Get(':id/counts')
  @RequirePermission(PO_PURCHASES.view)
  @ApiFindCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseCountsResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Returns how far a purchase's items have got and where it stands as a whole
  @Get(':id/progress')
  @RequirePermission(PO_PURCHASES.view)
  @ApiFindProgress()
  findProgress(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseProgressSummaryResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/progress`);
    return this.service.findProgress(id);
  }

  // Returns the actions a purchase offers and why the others are blocked
  @Get(':id/actions')
  @RequirePermission(PO_PURCHASES.view)
  @ApiFindActions()
  findActions(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseActionsResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/actions`);
    return this.service.findActions(id);
  }

  // Returns a page of what was done to a purchase and by whom, the newest first
  @Get(':id/activities')
  @RequirePermission(PO_PURCHASES.activity.view)
  @ApiFindActivities()
  findActivities(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ActivityPageQueryDto,
    @OrgId() orgId: string,
    @UserId() userId: string,
  ): Promise<ActivityPageResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/activities`);
    return this.service.findActivities(id, query, orgId, userId);
  }

  // Returns a purchase's activity calendar: its first and last activity, counted by the hour or the day
  @Get(':id/activities/calendar')
  @RequirePermission(PO_PURCHASES.activity.view)
  @ApiFindActivityCalendar()
  findActivityCalendar(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ActivityCalendarQueryDto,
    @UserId() userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/activities/calendar`);
    return this.service.findActivityCalendar(id, query, userId);
  }

  // Counts a purchase's items in each bucket of the items table
  @Get(':id/items/facets')
  @RequirePermission(PO_PURCHASES.view)
  @ApiFindItemFacets()
  findItemFacets(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseItemFacetsResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/items/facets`);
    return this.service.findItemFacets(id);
  }

  // Counts what a purchase item's page lists
  @Get(':id/items/:itemId/counts')
  @RequirePermission(PO_PURCHASES.view)
  @ApiFindItemCounts()
  findItemCounts(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<PurchaseItemCountsResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/items/${itemId}/counts`);
    return this.service.findItemCounts(id, itemId);
  }

  // Returns how far a purchase item has got, in all and per supplier
  @Get(':id/items/:itemId/progress')
  @RequirePermission(PO_PURCHASES.view)
  @ApiFindItemProgress()
  findItemProgress(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<PurchaseItemProgressResponseDto> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/items/${itemId}/progress`);
    return this.service.findItemProgress(id, itemId);
  }

  // Returns a purchase item's stock at its site, or null while the site does not carry it
  @Get(':id/items/:itemId/site-stock')
  @RequirePermission(PO_PURCHASES.view)
  @ApiFindItemSiteStock()
  findItemSiteStock(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<PurchaseItemSiteStockResponseDto | null> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/items/${itemId}/site-stock`);
    return this.service.findItemSiteStock(id, itemId);
  }

  // Returns the step a supplier sells a purchase item in at the item's site, per unit
  @Get(':id/items/:itemId/order-multiples')
  @RequirePermission(PO_PURCHASES.view)
  @ApiFindItemOrderMultiples()
  findItemOrderMultiples(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Query() query: PurchaseItemOrderMultiplesQueryDto,
  ): Promise<PurchaseItemOrderMultipleResponseDto[]> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/items/${itemId}/order-multiples`);
    return this.service.findItemOrderMultiples(id, itemId, query.supplierId);
  }

  // Previews releasing items: the draft POs it joins or opens, the rates it needs and what keeps each item back
  @Post(':id/items/release-preview')
  @RequirePermission(PO_PURCHASES.release)
  @HttpCode(HttpStatus.OK)
  @ApiFindReleasePreview()
  findReleasePreview(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PurchaseItemIdsDto,
    @OrgId() orgId: string,
  ): Promise<PurchaseReleasePreviewResponseDto> {
    this.logger.log(`POST /commerce-api/po/purchases/${id}/items/release-preview — ${dto.itemIds.length} selected`);
    return this.service.findReleasePreview(id, dto, orgId);
  }

  // Previews releasing allocations: the draft POs it joins or opens, the rates it needs and what keeps each allocation back
  @Post(':id/allocations/release-preview')
  @RequirePermission(PO_PURCHASES.release)
  @HttpCode(HttpStatus.OK)
  @ApiFindAllocationReleasePreview()
  findAllocationReleasePreview(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PurchaseAllocationIdsDto,
    @OrgId() orgId: string,
  ): Promise<PurchaseReleasePreviewResponseDto> {
    this.logger.log(
      `POST /commerce-api/po/purchases/${id}/allocations/release-preview — ${dto.allocationIds.length} selected`,
    );
    return this.service.findAllocationReleasePreview(id, dto, orgId);
  }

  // Returns one row per supplier a purchase's items are allocated to, with how far its allocations got and its POs
  @Get(':id/suppliers')
  @RequirePermission(PO_PURCHASES.view)
  @ApiFindSuppliers()
  findSuppliers(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseSupplierSummaryResponseDto[]> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/suppliers`);
    return this.service.findSuppliers(id);
  }

  // Returns the documents of each supplier on a purchase
  @Get(':id/documents')
  @RequirePermission(PO_PURCHASES.view)
  @ApiFindDocuments()
  findDocuments(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseSupplierDocumentsResponseDto[]> {
    this.logger.log(`GET /commerce-api/po/purchases/${id}/documents`);
    return this.service.findDocuments(id);
  }

  // Returns every site of the purchasing organization with its purchasing rules
  @Get('settings')
  @RequirePermission(PO_PURCHASES.siteRules.view)
  @ApiFindSettings()
  findSettings(@OrgId() orgId: string): Promise<PurchaseSettingsRowResponseDto[]> {
    this.logger.log('GET /commerce-api/po/purchases/settings');
    return this.service.findSettings(orgId);
  }

  // Deletes an open purchase none of whose items is released
  @Delete(':id')
  @RequirePermission(PO_PURCHASES.delete)
  @ApiDelete()
  delete(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/purchases/${id}`);
    return this.service.delete(id);
  }

  // Removes an item from a purchase
  @Delete(':id/items/:itemId')
  @RequirePermission(PO_PURCHASES.edit)
  @ApiDeleteItem()
  deleteItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/purchases/${id}/items/${itemId}`);
    return this.service.deleteItem(id, itemId);
  }

  // Removes many items from a purchase at once — one call, so a refusal leaves every item in place
  @Delete(':id/items')
  @RequirePermission(PO_PURCHASES.edit)
  @ApiBulkDeleteItems()
  bulkDeleteItems(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: BulkDeletePurchaseItemsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/purchases/${id}/items — ${dto.itemIds.length} selected`);
    return this.service.bulkDeleteItems(id, dto);
  }

  // Removes an allocation from a purchase
  @Delete(':id/allocations/:allocationId')
  @RequirePermission(PO_PURCHASES.allocate)
  @ApiDeleteAllocation()
  deleteAllocation(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('allocationId', new ParseUUIDPipe()) allocationId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/po/purchases/${id}/allocations/${allocationId}`);
    return this.service.deleteAllocation(id, allocationId);
  }
}
