import type { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import type { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { ActivitiesGatewayService } from '@commerce/activities/services/activities-gateway.service';
import type { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import type { PurchaseOwnership } from '@commerce/purchases/constants/purchase.constants';
import type { BulkCreateSitePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-create-site-purchase-items.dto';
import type { BulkDeletePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-delete-purchase-items.dto';
import type { BulkSetPurchaseItemsNeededByDto } from '@commerce/purchases/dto/request/bulk-set-purchase-items-needed-by.dto';
import type { CancelPurchaseDto } from '@commerce/purchases/dto/request/cancel-purchase.dto';
import type { ChangePurchaseNotesDto } from '@commerce/purchases/dto/request/change-purchase-notes.dto';
import type { CreateDirectReceiptDto } from '@commerce/purchases/dto/request/create-direct-receipt.dto';
import type { CreatePurchaseSupplierBillingDto } from '@commerce/purchases/dto/request/create-purchase-supplier-billing.dto';
import type { CreateSitePurchaseDto } from '@commerce/purchases/dto/request/create-site-purchase.dto';
import type { CreateSitePurchaseItemDto } from '@commerce/purchases/dto/request/create-site-purchase-item.dto';
import type { DirectReceiptOpenLinesQueryDto } from '@commerce/purchases/dto/request/direct-receipt-open-lines-query.dto';
import type { ReceiveWithInvoiceDto } from '@commerce/purchases/dto/request/receive-with-invoice.dto';
import type { ReceiveWithInvoiceOpenLinesQueryDto } from '@commerce/purchases/dto/request/receive-with-invoice-open-lines-query.dto';
import type { UpdateSitePurchaseItemDto } from '@commerce/purchases/dto/request/update-site-purchase-item.dto';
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
  PurchaseItemTableRowResponseDto,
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
import type { PurchaseTableRowResponseDto } from '@commerce/purchases/dto/response/purchase-table-row-response.dto';
import type { ReceiveWithInvoiceDetailResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-detail-response.dto';
import type { ReceiveWithInvoiceOpenLineResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-open-line-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { purchaseActivitySubject } from '@vritti/commerce-activities';
import { OwnerNameService } from '@/owner-names/owner-name.service';

type UnnamedPurchase = Omit<PurchaseResponseDto, 'owner'>;

type UnnamedPurchaseRow = Omit<PurchaseTableRowResponseDto, 'owner'>;

type UnnamedItemRow = Omit<PurchaseItemTableRowResponseDto, 'siteName' | 'siteCode'>;

type UnnamedAllocationRow = Omit<PurchaseItemAllocationTableResponseDto['result'][number], 'supplyingSite'>;

type UnnamedItemView = Omit<PurchaseItemViewResponseDto, 'siteName' | 'siteCode'>;

@Injectable()
export class PurchasesGatewayService {
  private readonly logger = new Logger(PurchasesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
    private readonly activities: ActivitiesGatewayService,
  ) {}

  // Raises a purchase at the site in a purchasing organization serving it
  create(dto: CreateSitePurchaseDto): Promise<CreateResponseDto<CreatedPurchaseResponseDto>> {
    this.logger.log(`site.purchases.create — purchasingOrganizationId: ${dto.purchasingOrganizationId}`);
    return this.nats.send('commerce', 'site.purchases.create', dto);
  }

  // Adds an item the site carries to a purchase it raised
  createItem(id: string, dto: CreateSitePurchaseItemDto): Promise<CreateResponseDto<CreatedPurchaseItemResponseDto>> {
    this.logger.log(`site.purchases.items.create — id: ${id}, inventoryItemId: ${dto.inventoryItemId}`);
    return this.nats.send('commerce', 'site.purchases.items.create', { id, ...dto });
  }

  // Adds many items to a purchase the site raised at once, each a new line
  bulkCreateItems(
    id: string,
    dto: BulkCreateSitePurchaseItemsDto,
  ): Promise<CreateResponseDto<CreatedPurchaseItemsResponseDto>> {
    this.logger.log(`site.purchases.items.bulkCreate — id: ${id}, ${dto.items.length} items`);
    return this.nats.send('commerce', 'site.purchases.items.bulkCreate', { id, ...dto });
  }

  // Drafts a supplier invoice for the received, uninvoiced goods of the supplier's POs invoiced on their own
  createSupplierBilling(
    dto: CreatePurchaseSupplierBillingDto,
  ): Promise<CreateResponseDto<CreatedPurchaseSupplierBillingResponseDto>> {
    this.logger.log(
      `site.purchases.supplierBilling.create — supplierId: ${dto.supplierId}, invoice: ${dto.documentNumber}`,
    );
    return this.nats.send('commerce', 'site.purchases.supplierBilling.create', dto);
  }

  // Drafts a Receive with Invoice: the inbound deliveries, goods receipts and supplier invoice of the supplier's invoice
  createReceiveWithInvoice(
    dto: ReceiveWithInvoiceDto,
  ): Promise<CreateResponseDto<CreatedPurchaseSupplierBillingResponseDto>> {
    this.logger.log(
      `site.purchases.receiveWithInvoices.create — supplierId: ${dto.supplierId}, invoice: ${dto.documentNumber}, lines: ${dto.lines.length}`,
    );
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.create', dto);
  }

  // Drafts a direct receipt of what a supplier delivered against released allocations across the site's open purchases
  createDirectReceipt(dto: CreateDirectReceiptDto): Promise<CreateResponseDto<CreatedGoodsReceiptResponseDto>> {
    this.logger.log(`site.purchases.directReceipts.create — supplierId: ${dto.supplierId}, lines: ${dto.lines.length}`);
    return this.nats.send('commerce', 'site.purchases.directReceipts.create', dto);
  }

  // Changes an item of a purchase the site raised while it is not allocated or released
  updateItem(id: string, itemId: string, dto: UpdateSitePurchaseItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.update — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'site.purchases.items.update', { id, itemId, ...dto });
  }

  // Sets or clears the needed-by date of many items of a purchase the site raised at once
  bulkSetItemsNeededBy(id: string, dto: BulkSetPurchaseItemsNeededByDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.bulkSetNeededBy — id: ${id}, ${dto.purchaseItemIds.length} items`);
    return this.nats.send('commerce', 'site.purchases.items.bulkSetNeededBy', { id, ...dto });
  }

  // Replaces a draft Receive with Invoice
  updateReceiveWithInvoice(invoiceId: string, dto: ReceiveWithInvoiceDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.receiveWithInvoices.update — invoiceId: ${invoiceId}, lines: ${dto.lines.length}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.update', { invoiceId, ...dto });
  }

  // Changes the notes of a purchase the site raised
  changeNotes(id: string, dto: ChangePurchaseNotesDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.changeNotes — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.changeNotes', { id, ...dto });
  }

  // Cancels a purchase the site raised while nothing of it is allocated, with a reason
  cancel(id: string, dto: CancelPurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.cancel — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.cancel', { id, ...dto });
  }

  // Sends a purchase the site raised to the purchasing organization for approval
  submit(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.submit — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.submit', { id });
  }

  // Takes a submitted purchase the site raised back to a draft
  withdraw(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.withdraw — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.withdraw', { id });
  }

  // Posts a draft Receive with Invoice's goods receipts and its supplier invoice
  postReceiveWithInvoice(invoiceId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.receiveWithInvoices.post — invoiceId: ${invoiceId}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.post', { invoiceId });
  }

  // Returns one purchase the site sees, the site that raised it named
  async findById(id: string, orgId: string): Promise<PurchaseResponseDto> {
    this.logger.log(`site.purchases.findById — id: ${id}`);
    const purchase = await this.nats.send<UnnamedPurchase>('commerce', 'site.purchases.findById', { id });
    const [named] = await this.ownerNames.withPurchasingOwners(orgId, [purchase]);
    return named;
  }

  // Returns one item of a purchase the site sees as its own page shows it, its site named
  async findItemById(id: string, itemId: string, orgId: string): Promise<PurchaseItemViewResponseDto> {
    this.logger.log(`site.purchases.items.findById — id: ${id}, itemId: ${itemId}`);
    const item = await this.nats.send<UnnamedItemView>('commerce', 'site.purchases.items.findById', { id, itemId });
    const [named] = await this.ownerNames.withSiteNames(orgId, [item]);
    return named;
  }

  // Returns a Receive with Invoice with its lines, purchases, receipts and holds
  findReceiveWithInvoiceById(invoiceId: string): Promise<ReceiveWithInvoiceDetailResponseDto> {
    this.logger.log(`site.purchases.receiveWithInvoices.findById — invoiceId: ${invoiceId}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.findById', { invoiceId });
  }

  // Returns one page of the purchases the site raised, or of the purchasing organizations' purchases holding items for
  // it, each one a site raised naming that site, with server-stored table state
  async findForTable(
    ownership: PurchaseOwnership | undefined,
    userId: string,
    orgId: string,
  ): Promise<PurchaseTableResponseDto> {
    this.logger.log(`site.purchases.table — ownership: ${ownership ?? 'all'}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-site-purchases');
    const { result, count } = await this.nats.send<{ result: UnnamedPurchaseRow[]; count: number }>(
      'commerce',
      'site.purchases.table',
      { ownership, ...state },
    );
    return {
      result: await this.ownerNames.withPurchasingOwners(orgId, result),
      count,
      state,
      activeViewId,
    };
  }

  // Returns one page of the site's items on a purchase with how far each has got and its site named, with server-stored
  // table state
  async findItemsTable(id: string, userId: string, orgId: string): Promise<PurchaseItemTableResponseDto> {
    this.logger.log(`site.purchases.items.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-purchase-${id}-items`,
    );
    const { result, count } = await this.nats.send<{ result: UnnamedItemRow[]; count: number }>(
      'commerce',
      'site.purchases.items.table',
      { id, ...state },
    );
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns one page of the items the site carries that a purchase it raised does not hold yet, with server-stored table
  // state
  async findItemCandidatesTable(id: string, userId: string): Promise<PurchaseItemCandidateTableResponseDto> {
    this.logger.log(`site.purchases.items.candidatesTable — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-site-purchase-add-items',
    );
    const { result, count } = await this.nats.send<
      Omit<PurchaseItemCandidateTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'site.purchases.items.candidatesTable', { id, ...state });
    return { result, count, state, activeViewId };
  }

  // Returns one page of a purchase item's allocations to suppliers, with server-stored table state
  async findItemAllocationsTable(
    id: string,
    itemId: string,
    userId: string,
    orgId: string,
  ): Promise<PurchaseItemAllocationTableResponseDto> {
    this.logger.log(`site.purchases.items.allocations.table — id: ${id}, itemId: ${itemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-purchase-${id}-item-${itemId}-allocations`,
    );
    const { result, count } = await this.nats.send<{ result: UnnamedAllocationRow[]; count: number }>(
      'commerce',
      'site.purchases.items.allocations.table',
      { id, itemId, ...state },
    );
    return { result: await this.ownerNames.withSupplyingSites(orgId, result), count, state, activeViewId };
  }

  // Returns one page of the document lines that move a purchase item, with server-stored table state
  async findItemDocumentsTable(
    id: string,
    itemId: string,
    userId: string,
  ): Promise<PurchaseItemDocumentTableResponseDto> {
    this.logger.log(`site.purchases.items.documents.table — id: ${id}, itemId: ${itemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-purchase-${id}-item-${itemId}-documents`,
    );
    const { result, count } = await this.nats.send<
      Omit<PurchaseItemDocumentTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'site.purchases.items.documents.table', { id, itemId, ...state });
    return { result, count, state, activeViewId };
  }

  // Counts a purchase's item lines for the site, the suppliers they are allocated to and its requested quotations
  findCounts(id: string): Promise<PurchaseCountsResponseDto> {
    this.logger.log(`site.purchases.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.findCounts', { id });
  }

  // Returns how far the site's items on a purchase have got and where it stands as a whole
  findProgress(id: string): Promise<PurchaseProgressSummaryResponseDto> {
    this.logger.log(`site.purchases.findProgress — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.findProgress', { id });
  }

  // Returns what the site may do with a purchase and why the rest is blocked
  findActions(id: string): Promise<PurchaseActionsResponseDto> {
    this.logger.log(`site.purchases.findActions — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.findActions', { id });
  }

  // Returns the newest activities of a purchase and who did each, before the point the user's saved context jumped to
  // (or now); the feed pushes a jump to the state and reloads this
  findActivities(
    id: string,
    query: ActivityPageQueryDto,
    orgId: string,
    userId: string,
  ): Promise<ActivityPageResponseDto> {
    return this.activities.findPage('site', orgId, userId, purchaseActivitySubject(id), query);
  }

  // Returns a purchase's activity calendar: its first and last activity, counted by the hour or the day
  findActivityCalendar(
    id: string,
    query: ActivityCalendarQueryDto,
    userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    return this.activities.findCalendar('site', userId, purchaseActivitySubject(id), query);
  }

  // Counts the site's items on a purchase in each bucket of the items table
  findItemFacets(id: string): Promise<PurchaseItemFacetsResponseDto> {
    this.logger.log(`site.purchases.items.findFacets — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.items.findFacets', { id });
  }

  // Counts what a purchase item's page lists
  findItemCounts(id: string, itemId: string): Promise<PurchaseItemCountsResponseDto> {
    this.logger.log(`site.purchases.items.findCounts — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'site.purchases.items.findCounts', { id, itemId });
  }

  // Returns how far a purchase item has got, in all and per supplier
  findItemProgress(id: string, itemId: string): Promise<PurchaseItemProgressResponseDto> {
    this.logger.log(`site.purchases.items.findProgress — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'site.purchases.items.findProgress', { id, itemId });
  }

  // Returns the site's stock of a purchase item, or null while the site does not carry it
  findItemSiteStock(id: string, itemId: string): Promise<PurchaseItemSiteStockResponseDto | null> {
    this.logger.log(`site.purchases.items.findSiteStock — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'site.purchases.items.findSiteStock', { id, itemId });
  }

  // Returns one row per supplier the site's items on a purchase are allocated to, with how far its allocations got and
  // the site's POs
  findSuppliers(id: string): Promise<PurchaseSupplierSummaryResponseDto[]> {
    this.logger.log(`site.purchases.suppliers — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.suppliers', { id });
  }

  // Returns the documents of each supplier on a purchase that the site sees
  findDocuments(id: string): Promise<PurchaseSupplierDocumentsResponseDto[]> {
    this.logger.log(`site.purchases.suppliers.findDocuments — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.suppliers.findDocuments', { id });
  }

  // Returns the supplier's allocations and order lines still open to receive and invoice at once
  findReceiveWithInvoiceOpenLines(
    query: ReceiveWithInvoiceOpenLinesQueryDto,
  ): Promise<ReceiveWithInvoiceOpenLineResponseDto[]> {
    this.logger.log(`site.purchases.receiveWithInvoices.openLines — supplierId: ${query.supplierId}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.openLines', query);
  }

  // Returns the supplier's released allocations a direct receipt may still receive at the site
  findDirectReceiptOpenLines(query: DirectReceiptOpenLinesQueryDto): Promise<DirectReceiptOpenLineResponseDto[]> {
    this.logger.log(`site.purchases.directReceipts.openLines — supplierId: ${query.supplierId}`);
    return this.nats.send('commerce', 'site.purchases.directReceipts.openLines', query);
  }

  // Removes an item from a purchase the site raised while it is not allocated or released
  deleteItem(id: string, itemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.delete — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'site.purchases.items.delete', { id, itemId });
  }

  // Removes many items from a purchase the site raised at once
  bulkDeleteItems(id: string, dto: BulkDeletePurchaseItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.bulkDelete — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'site.purchases.items.bulkDelete', { id, ...dto });
  }

  // Discards a draft Receive with Invoice and the documents it drafted
  discardReceiveWithInvoice(invoiceId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.receiveWithInvoices.discard — invoiceId: ${invoiceId}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.discard', { invoiceId });
  }
}
