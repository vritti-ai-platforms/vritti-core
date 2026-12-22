import { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import type { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import type { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import { BulkCreateSitePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-create-site-purchase-items.dto';
import { BulkDeletePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-delete-purchase-items.dto';
import { BulkSetPurchaseItemsNeededByDto } from '@commerce/purchases/dto/request/bulk-set-purchase-items-needed-by.dto';
import { CancelPurchaseDto } from '@commerce/purchases/dto/request/cancel-purchase.dto';
import { ChangePurchaseNotesDto } from '@commerce/purchases/dto/request/change-purchase-notes.dto';
import { CreateDirectReceiptDto } from '@commerce/purchases/dto/request/create-direct-receipt.dto';
import { CreatePurchaseSupplierBillingDto } from '@commerce/purchases/dto/request/create-purchase-supplier-billing.dto';
import { CreateSitePurchaseDto } from '@commerce/purchases/dto/request/create-site-purchase.dto';
import { CreateSitePurchaseItemDto } from '@commerce/purchases/dto/request/create-site-purchase-item.dto';
import { DirectReceiptOpenLinesQueryDto } from '@commerce/purchases/dto/request/direct-receipt-open-lines-query.dto';
import { ReceiveWithInvoiceDto } from '@commerce/purchases/dto/request/receive-with-invoice.dto';
import { ReceiveWithInvoiceOpenLinesQueryDto } from '@commerce/purchases/dto/request/receive-with-invoice-open-lines-query.dto';
import { SitePurchasesTableQueryDto } from '@commerce/purchases/dto/request/site-purchases-table-query.dto';
import { UpdateSitePurchaseItemDto } from '@commerce/purchases/dto/request/update-site-purchase-item.dto';
import type { CreatedPurchaseItemResponseDto } from '@commerce/purchases/dto/response/created-purchase-item-response.dto';
import type { CreatedPurchaseItemsResponseDto } from '@commerce/purchases/dto/response/created-purchase-items-response.dto';
import type { CreatedPurchaseResponseDto } from '@commerce/purchases/dto/response/created-purchase-response.dto';
import type { CreatedPurchaseSupplierBillingResponseDto } from '@commerce/purchases/dto/response/created-purchase-supplier-billing-response.dto';
import type { DirectReceiptOpenLineResponseDto } from '@commerce/purchases/dto/response/direct-receipt-open-line-response.dto';
import type {
  PurchaseActionsResponseDto,
  PurchaseCountsResponseDto,
  PurchaseProgressSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-detail-response.dto';
import type { PurchaseItemCandidateTableResponseDto } from '@commerce/purchases/dto/response/purchase-item-candidate-table-response.dto';
import type {
  PurchaseItemFacetsResponseDto,
  PurchaseItemTableResponseDto,
} from '@commerce/purchases/dto/response/purchase-item-table-response.dto';
import type {
  PurchaseItemAllocationTableResponseDto,
  PurchaseItemCountsResponseDto,
  PurchaseItemDocumentTableResponseDto,
  PurchaseItemProgressResponseDto,
  PurchaseItemSiteStockResponseDto,
  PurchaseItemViewResponseDto,
} from '@commerce/purchases/dto/response/purchase-item-view-response.dto';
import type { PurchaseResponseDto } from '@commerce/purchases/dto/response/purchase-response.dto';
import type {
  PurchaseSupplierDocumentsResponseDto,
  PurchaseSupplierSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-supplier-response.dto';
import type { PurchaseTableResponseDto } from '@commerce/purchases/dto/response/purchase-table-response.dto';
import type { ReceiveWithInvoiceDetailResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-detail-response.dto';
import type { ReceiveWithInvoiceOpenLineResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-open-line-response.dto';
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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthType, Require, UserId } from '@vritti/api-sdk/auth';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { SITE_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { SessionTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { OrgId } from '@/security/decorators';
import {
  ApiBulkCreateItems,
  ApiBulkDeleteItems,
  ApiBulkSetItemsNeededBy,
  ApiCancel,
  ApiChangeNotes,
  ApiCreate,
  ApiCreateDirectReceipt,
  ApiCreateItem,
  ApiCreateReceiveWithInvoice,
  ApiCreateSupplierBilling,
  ApiDeleteItem,
  ApiDiscardReceiveWithInvoice,
  ApiFindActions,
  ApiFindActivities,
  ApiFindActivityCalendar,
  ApiFindById,
  ApiFindCounts,
  ApiFindDirectReceiptOpenLines,
  ApiFindDocuments,
  ApiFindItemById,
  ApiFindItemCounts,
  ApiFindItemFacets,
  ApiFindItemProgress,
  ApiFindItemSiteStock,
  ApiFindProgress,
  ApiFindReceiveWithInvoiceById,
  ApiFindReceiveWithInvoiceOpenLines,
  ApiFindSuppliers,
  ApiGetItemAllocationsTable,
  ApiGetItemCandidatesTable,
  ApiGetItemDocumentsTable,
  ApiGetItemsTable,
  ApiGetTable,
  ApiPostReceiveWithInvoice,
  ApiSubmit,
  ApiUpdateItem,
  ApiUpdateReceiveWithInvoice,
  ApiWithdraw,
} from './docs/purchases-gateway.docs';
import { PurchasesGatewayService } from './services/purchases-gateway.service';

@ApiTags('Commerce - Purchases')
@ApiBearerAuth()
@Require(AuthType.Session, SessionTypeValues.WEB)
@RequireFeature(SITE_PURCHASES.featureCode)
@Controller('site/purchases')
export class PurchasesGatewayController {
  private readonly logger = new Logger(PurchasesGatewayController.name);

  constructor(private readonly service: PurchasesGatewayService) {}

  // Raises a purchase at the site in a purchasing organization serving it
  @Post()
  @RequirePermission(SITE_PURCHASES.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreate()
  create(@Body() dto: CreateSitePurchaseDto): Promise<CreateResponseDto<CreatedPurchaseResponseDto>> {
    this.logger.log('POST /commerce-api/site/purchases');
    return this.service.create(dto);
  }

  // Adds an item the site carries to a purchase it raised
  @Post(':id/items')
  @RequirePermission(SITE_PURCHASES.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateItem()
  createItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: CreateSitePurchaseItemDto,
  ): Promise<CreateResponseDto<CreatedPurchaseItemResponseDto>> {
    this.logger.log(`POST /commerce-api/site/purchases/${id}/items`);
    return this.service.createItem(id, dto);
  }

  // Adds many items to a purchase the site raised at once, each a new line
  @Post(':id/items/bulk')
  @RequirePermission(SITE_PURCHASES.add)
  @HttpCode(HttpStatus.CREATED)
  @ApiBulkCreateItems()
  bulkCreateItems(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: BulkCreateSitePurchaseItemsDto,
  ): Promise<CreateResponseDto<CreatedPurchaseItemsResponseDto>> {
    this.logger.log(`POST /commerce-api/site/purchases/${id}/items/bulk`);
    return this.service.bulkCreateItems(id, dto);
  }

  // Drafts a supplier invoice for the received goods of the supplier's POs invoiced on their own
  @Post('supplier-billing')
  @RequirePermission(SITE_PURCHASES.invoice)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateSupplierBilling()
  createSupplierBilling(
    @Body() dto: CreatePurchaseSupplierBillingDto,
  ): Promise<CreateResponseDto<CreatedPurchaseSupplierBillingResponseDto>> {
    this.logger.log('POST /commerce-api/site/purchases/supplier-billing');
    return this.service.createSupplierBilling(dto);
  }

  // Drafts a Receive with Invoice
  @Post('receive-with-invoices')
  @RequirePermission(SITE_PURCHASES.receive)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateReceiveWithInvoice()
  createReceiveWithInvoice(
    @Body() dto: ReceiveWithInvoiceDto,
  ): Promise<CreateResponseDto<CreatedPurchaseSupplierBillingResponseDto>> {
    this.logger.log('POST /commerce-api/site/purchases/receive-with-invoices');
    return this.service.createReceiveWithInvoice(dto);
  }

  // Drafts a direct receipt of what a supplier delivered against released allocations, across purchases
  @Post('direct-receipts')
  @RequirePermission(SITE_PURCHASES.receive)
  @HttpCode(HttpStatus.CREATED)
  @ApiCreateDirectReceipt()
  createDirectReceipt(@Body() dto: CreateDirectReceiptDto): Promise<CreateResponseDto<CreatedGoodsReceiptResponseDto>> {
    this.logger.log('POST /commerce-api/site/purchases/direct-receipts');
    return this.service.createDirectReceipt(dto);
  }

  // Changes an item of a purchase the site raised while it is not allocated or released
  @Patch(':id/items/:itemId')
  @RequirePermission(SITE_PURCHASES.edit)
  @ApiUpdateItem()
  updateItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @Body() dto: UpdateSitePurchaseItemDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/purchases/${id}/items/${itemId}`);
    return this.service.updateItem(id, itemId, dto);
  }

  // Sets or clears the needed-by date of many items of a purchase the site raised while none is allocated or released
  @Patch(':id/items/needed-by')
  @RequirePermission(SITE_PURCHASES.edit)
  @ApiBulkSetItemsNeededBy()
  bulkSetItemsNeededBy(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: BulkSetPurchaseItemsNeededByDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `PATCH /commerce-api/site/purchases/${id}/items/needed-by — ${dto.purchaseItemIds.length} selected`,
    );
    return this.service.bulkSetItemsNeededBy(id, dto);
  }

  // Replaces a draft Receive with Invoice
  @Put('receive-with-invoices/:invoiceId')
  @RequirePermission(SITE_PURCHASES.receive)
  @ApiUpdateReceiveWithInvoice()
  updateReceiveWithInvoice(
    @Param('invoiceId', new ParseUUIDPipe()) invoiceId: string,
    @Body() dto: ReceiveWithInvoiceDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PUT /commerce-api/site/purchases/receive-with-invoices/${invoiceId}`);
    return this.service.updateReceiveWithInvoice(invoiceId, dto);
  }

  // Changes the notes of a purchase the site raised
  @Patch(':id/notes')
  @RequirePermission(SITE_PURCHASES.edit)
  @ApiChangeNotes()
  changeNotes(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: ChangePurchaseNotesDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`PATCH /commerce-api/site/purchases/${id}/notes`);
    return this.service.changeNotes(id, dto);
  }

  // Cancels a draft or rejected purchase the site raised, with a reason
  @Post(':id/cancel')
  @RequirePermission(SITE_PURCHASES.delete)
  @HttpCode(HttpStatus.OK)
  @ApiCancel()
  cancel(@Param('id', new ParseUUIDPipe()) id: string, @Body() dto: CancelPurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/purchases/${id}/cancel`);
    return this.service.cancel(id, dto);
  }

  // Sends a purchase the site raised to the purchasing organization for approval
  @Post(':id/submit')
  @RequirePermission(SITE_PURCHASES.edit)
  @HttpCode(HttpStatus.OK)
  @ApiSubmit()
  submit(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/purchases/${id}/submit`);
    return this.service.submit(id);
  }

  // Takes a submitted purchase the site raised back to a draft
  @Post(':id/withdraw')
  @RequirePermission(SITE_PURCHASES.edit)
  @HttpCode(HttpStatus.OK)
  @ApiWithdraw()
  withdraw(@Param('id', new ParseUUIDPipe()) id: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/purchases/${id}/withdraw`);
    return this.service.withdraw(id);
  }

  // Posts a draft Receive with Invoice
  @Post('receive-with-invoices/:invoiceId/post')
  @RequirePermission(SITE_PURCHASES.receive)
  @HttpCode(HttpStatus.OK)
  @ApiPostReceiveWithInvoice()
  postReceiveWithInvoice(@Param('invoiceId', new ParseUUIDPipe()) invoiceId: string): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/purchases/receive-with-invoices/${invoiceId}/post`);
    return this.service.postReceiveWithInvoice(invoiceId);
  }

  // Returns one purchase the site sees, the site that raised it named
  @Get(':id')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindById()
  findById(@Param('id', new ParseUUIDPipe()) id: string, @OrgId() orgId: string): Promise<PurchaseResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}`);
    return this.service.findById(id, orgId);
  }

  // Returns one item of a purchase the site sees as its own page shows it, its site named
  @Get(':id/items/:itemId')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindItemById()
  findItemById(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @OrgId() orgId: string,
  ): Promise<PurchaseItemViewResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/items/${itemId}`);
    return this.service.findItemById(id, itemId, orgId);
  }

  // Returns one Receive with Invoice
  @Get('receive-with-invoices/:invoiceId')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindReceiveWithInvoiceById()
  findReceiveWithInvoiceById(
    @Param('invoiceId', new ParseUUIDPipe()) invoiceId: string,
  ): Promise<ReceiveWithInvoiceDetailResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/receive-with-invoices/${invoiceId}`);
    return this.service.findReceiveWithInvoiceById(invoiceId);
  }

  // Returns the purchases the site raised, the purchasing organizations' purchases holding items for it, or both, for the
  // data table
  @Get('table')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiGetTable()
  getTable(
    @Query() query: SitePurchasesTableQueryDto,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<PurchaseTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/table?ownership=${query.ownership ?? 'all'}`);
    return this.service.findForTable(query.ownership, userId, orgId);
  }

  // Returns one page of the site's items on a purchase with how far each has got
  @Get(':id/items/table')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiGetItemsTable()
  getItemsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<PurchaseItemTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/items/table`);
    return this.service.findItemsTable(id, userId, orgId);
  }

  // Returns one page of the items the site carries that a purchase it raised does not hold yet, to add from
  @Get(':id/items/candidates/table')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiGetItemCandidatesTable()
  getItemCandidatesTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @UserId() userId: string,
  ): Promise<PurchaseItemCandidateTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/items/candidates/table`);
    return this.service.findItemCandidatesTable(id, userId);
  }

  // Returns one page of a purchase item's allocations to suppliers
  @Get(':id/items/:itemId/allocations/table')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiGetItemAllocationsTable()
  getItemAllocationsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @UserId() userId: string,
    @OrgId() orgId: string,
  ): Promise<PurchaseItemAllocationTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/items/${itemId}/allocations/table`);
    return this.service.findItemAllocationsTable(id, itemId, userId, orgId);
  }

  // Returns one page of the document lines that move a purchase item
  @Get(':id/items/:itemId/documents/table')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiGetItemDocumentsTable()
  getItemDocumentsTable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
    @UserId() userId: string,
  ): Promise<PurchaseItemDocumentTableResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/items/${itemId}/documents/table`);
    return this.service.findItemDocumentsTable(id, itemId, userId);
  }

  // Counts a purchase's item lines for the site, the suppliers they are allocated to and its requested quotations
  @Get(':id/counts')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindCounts()
  findCounts(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseCountsResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/counts`);
    return this.service.findCounts(id);
  }

  // Returns how far the site's items on a purchase have got and where it stands as a whole
  @Get(':id/progress')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindProgress()
  findProgress(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseProgressSummaryResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/progress`);
    return this.service.findProgress(id);
  }

  // Returns what the site may do with a purchase and why the rest is blocked
  @Get(':id/actions')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindActions()
  findActions(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseActionsResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/actions`);
    return this.service.findActions(id);
  }

  // Returns a page of what was done to a purchase the site sees and by whom, the newest first
  @Get(':id/activities')
  @RequirePermission(SITE_PURCHASES.activity.view)
  @ApiFindActivities()
  findActivities(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ActivityPageQueryDto,
    @OrgId() orgId: string,
    @UserId() userId: string,
  ): Promise<ActivityPageResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/activities`);
    return this.service.findActivities(id, query, orgId, userId);
  }

  // Returns a purchase's activity calendar: its first and last activity, counted by the hour or the day
  @Get(':id/activities/calendar')
  @RequirePermission(SITE_PURCHASES.activity.view)
  @ApiFindActivityCalendar()
  findActivityCalendar(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ActivityCalendarQueryDto,
    @UserId() userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/activities/calendar`);
    return this.service.findActivityCalendar(id, query, userId);
  }

  // Counts the site's items on a purchase in each bucket of the items table
  @Get(':id/items/facets')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindItemFacets()
  findItemFacets(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseItemFacetsResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/items/facets`);
    return this.service.findItemFacets(id);
  }

  // Counts what a purchase item's page lists
  @Get(':id/items/:itemId/counts')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindItemCounts()
  findItemCounts(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<PurchaseItemCountsResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/items/${itemId}/counts`);
    return this.service.findItemCounts(id, itemId);
  }

  // Returns how far a purchase item has got, in all and per supplier
  @Get(':id/items/:itemId/progress')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindItemProgress()
  findItemProgress(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<PurchaseItemProgressResponseDto> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/items/${itemId}/progress`);
    return this.service.findItemProgress(id, itemId);
  }

  // Returns the site's stock of a purchase item, or null while the site does not carry it
  @Get(':id/items/:itemId/site-stock')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindItemSiteStock()
  findItemSiteStock(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<PurchaseItemSiteStockResponseDto | null> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/items/${itemId}/site-stock`);
    return this.service.findItemSiteStock(id, itemId);
  }

  // Returns one row per supplier the site's items on a purchase are allocated to, with how far its allocations got
  @Get(':id/suppliers')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindSuppliers()
  findSuppliers(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseSupplierSummaryResponseDto[]> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/suppliers`);
    return this.service.findSuppliers(id);
  }

  // Returns the documents of each supplier on a purchase that the site sees
  @Get(':id/documents')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindDocuments()
  findDocuments(@Param('id', new ParseUUIDPipe()) id: string): Promise<PurchaseSupplierDocumentsResponseDto[]> {
    this.logger.log(`GET /commerce-api/site/purchases/${id}/documents`);
    return this.service.findDocuments(id);
  }

  // Returns the supplier's allocations and order lines open to receive and invoice at once
  @Get('receive-with-invoices/open-lines')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindReceiveWithInvoiceOpenLines()
  findReceiveWithInvoiceOpenLines(
    @Query() query: ReceiveWithInvoiceOpenLinesQueryDto,
  ): Promise<ReceiveWithInvoiceOpenLineResponseDto[]> {
    this.logger.log('GET /commerce-api/site/purchases/receive-with-invoices/open-lines');
    return this.service.findReceiveWithInvoiceOpenLines(query);
  }

  // Returns the supplier's released allocations a direct receipt may still receive
  @Get('direct-receipts/open-lines')
  @RequirePermission(SITE_PURCHASES.view)
  @ApiFindDirectReceiptOpenLines()
  findDirectReceiptOpenLines(
    @Query() query: DirectReceiptOpenLinesQueryDto,
  ): Promise<DirectReceiptOpenLineResponseDto[]> {
    this.logger.log('GET /commerce-api/site/purchases/direct-receipts/open-lines');
    return this.service.findDirectReceiptOpenLines(query);
  }

  // Removes an item from a purchase the site raised while it is not allocated or released
  @Delete(':id/items/:itemId')
  @RequirePermission(SITE_PURCHASES.delete)
  @ApiDeleteItem()
  deleteItem(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('itemId', new ParseUUIDPipe()) itemId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/purchases/${id}/items/${itemId}`);
    return this.service.deleteItem(id, itemId);
  }

  // Removes many items from a purchase the site raised at once
  @Post(':id/items/bulk-delete')
  @RequirePermission(SITE_PURCHASES.delete)
  @HttpCode(HttpStatus.OK)
  @ApiBulkDeleteItems()
  bulkDeleteItems(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: BulkDeletePurchaseItemsDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`POST /commerce-api/site/purchases/${id}/items/bulk-delete`);
    return this.service.bulkDeleteItems(id, dto);
  }

  // Discards a draft Receive with Invoice
  @Delete('receive-with-invoices/:invoiceId')
  @RequirePermission(SITE_PURCHASES.receive)
  @ApiDiscardReceiveWithInvoice()
  discardReceiveWithInvoice(@Param('invoiceId', new ParseUUIDPipe()) invoiceId: string): Promise<SuccessResponseDto> {
    this.logger.log(`DELETE /commerce-api/site/purchases/receive-with-invoices/${invoiceId}`);
    return this.service.discardReceiveWithInvoice(invoiceId);
  }
}
