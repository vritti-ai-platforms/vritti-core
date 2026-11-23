import type { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import type { BulkCreatePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-create-purchase-items.dto';
import type { BulkDeletePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-delete-purchase-items.dto';
import type { CancelPurchaseDto } from '@commerce/purchases/dto/request/cancel-purchase.dto';
import type { ChangePurchaseMinQuotationsDto } from '@commerce/purchases/dto/request/change-purchase-min-quotations.dto';
import type { ChangePurchaseNotesDto } from '@commerce/purchases/dto/request/change-purchase-notes.dto';
import type { ClosePurchaseDto } from '@commerce/purchases/dto/request/close-purchase.dto';
import type { CreateDirectReceiptDto } from '@commerce/purchases/dto/request/create-direct-receipt.dto';
import type { CreatePurchaseDto } from '@commerce/purchases/dto/request/create-purchase.dto';
import type { CreatePurchaseAllocationDto } from '@commerce/purchases/dto/request/create-purchase-allocation.dto';
import type { CreatePurchaseAllocationsFromQuotationDto } from '@commerce/purchases/dto/request/create-purchase-allocations-from-quotation.dto';
import type { CreatePurchaseItemDto } from '@commerce/purchases/dto/request/create-purchase-item.dto';
import type { CreatePurchaseSupplierInvoiceDto } from '@commerce/purchases/dto/request/create-purchase-supplier-invoice.dto';
import type { DirectReceiptOpenLinesQueryDto } from '@commerce/purchases/dto/request/direct-receipt-open-lines-query.dto';
import type { DisablePurchaseQuotationsDto } from '@commerce/purchases/dto/request/disable-purchase-quotations.dto';
import type { EnablePurchaseQuotationsDto } from '@commerce/purchases/dto/request/enable-purchase-quotations.dto';
import type { OrderPurchaseAllocationsDto } from '@commerce/purchases/dto/request/order-purchase-allocations.dto';
import type { PurchaseItemIdsDto } from '@commerce/purchases/dto/request/purchase-item-ids.dto';
import type { ReceiveWithInvoiceDto } from '@commerce/purchases/dto/request/receive-with-invoice.dto';
import type { ReceiveWithInvoiceOpenLinesQueryDto } from '@commerce/purchases/dto/request/receive-with-invoice-open-lines-query.dto';
import type { ReleaseListedPurchaseItemsDto } from '@commerce/purchases/dto/request/release-listed-purchase-items.dto';
import type { ReleasePurchaseItemsDto } from '@commerce/purchases/dto/request/release-purchase-items.dto';
import type { RequestPurchaseQuotationDto } from '@commerce/purchases/dto/request/request-purchase-quotation.dto';
import type { UpdatePurchaseAllocationDto } from '@commerce/purchases/dto/request/update-purchase-allocation.dto';
import type { UpdatePurchaseItemDto } from '@commerce/purchases/dto/request/update-purchase-item.dto';
import type { CreatedPurchaseAllocationResponseDto } from '@commerce/purchases/dto/response/created-purchase-allocation-response.dto';
import type { CreatedPurchaseItemResponseDto } from '@commerce/purchases/dto/response/created-purchase-item-response.dto';
import type { CreatedPurchaseItemsResponseDto } from '@commerce/purchases/dto/response/created-purchase-items-response.dto';
import type { CreatedPurchaseResponseDto } from '@commerce/purchases/dto/response/created-purchase-response.dto';
import type { CreatedPurchaseSupplierInvoiceResponseDto } from '@commerce/purchases/dto/response/created-purchase-supplier-invoice-response.dto';
import type { DirectReceiptOpenLineResponseDto } from '@commerce/purchases/dto/response/direct-receipt-open-line-response.dto';
import type {
  PurchaseActionsResponseDto,
  PurchaseCountsResponseDto,
  PurchaseDetailResponseDto,
  PurchaseProgressSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-detail-response.dto';
import type { PurchaseItemCandidateTableResponseDto } from '@commerce/purchases/dto/response/purchase-item-candidate-table-response.dto';
import type {
  PurchaseItemListRowResponseDto,
  PurchaseItemListTableResponseDto,
} from '@commerce/purchases/dto/response/purchase-item-list-response.dto';
import type {
  PurchaseItemComparisonTableResponseDto,
  PurchaseItemFacetsResponseDto,
  PurchaseItemTableResponseDto,
} from '@commerce/purchases/dto/response/purchase-item-table-response.dto';
import type {
  PurchaseItemAllocationTableResponseDto,
  PurchaseItemCountsResponseDto,
  PurchaseItemDocumentTableResponseDto,
  PurchaseItemProgressResponseDto,
  PurchaseItemQuoteTableResponseDto,
  PurchaseItemSiteStockResponseDto,
  PurchaseItemViewResponseDto,
} from '@commerce/purchases/dto/response/purchase-item-view-response.dto';
import type {
  PurchaseQuotationResponseDto,
  PurchaseQuotationTableResponseDto,
} from '@commerce/purchases/dto/response/purchase-quotation-response.dto';
import type { PurchaseReleasePreviewResponseDto } from '@commerce/purchases/dto/response/purchase-release-preview-response.dto';
import type { PurchaseSettingsResponseDto } from '@commerce/purchases/dto/response/purchase-settings-response.dto';
import type {
  PurchaseSupplierDocumentsResponseDto,
  PurchaseSupplierSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-supplier-response.dto';
import type { PurchaseTableResponseDto } from '@commerce/purchases/dto/response/purchase-table-response.dto';
import type { PurchaseTableRowResponseDto } from '@commerce/purchases/dto/response/purchase-table-row-response.dto';
import type { ReceiveWithInvoiceDetailResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-detail-response.dto';
import type { ReceiveWithInvoiceOpenLineResponseDto } from '@commerce/purchases/dto/response/receive-with-invoice-open-line-response.dto';
import type { RequestedPurchaseQuotationResponseDto } from '@commerce/purchases/dto/response/requested-purchase-quotation-response.dto';
import { PurchaseNamesService, type UnnamedPurchase } from '@commerce/purchases/services/purchase-names.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

@Injectable()
export class PurchasesGatewayService {
  private readonly logger = new Logger(PurchasesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
    private readonly purchaseNames: PurchaseNamesService,
  ) {}

  // Creates a purchase at the site, optionally with its items
  create(dto: CreatePurchaseDto): Promise<CreateResponseDto<CreatedPurchaseResponseDto>> {
    this.logger.log('site.purchases.create');
    return this.nats.send('commerce', 'site.purchases.create', dto);
  }

  // Adds an item the purchase does not have yet
  createItem(id: string, dto: CreatePurchaseItemDto): Promise<CreateResponseDto<CreatedPurchaseItemResponseDto>> {
    this.logger.log(`site.purchases.items.create — id: ${id}, inventoryItemId: ${dto.inventoryItemId}`);
    return this.nats.send('commerce', 'site.purchases.items.create', { id, ...dto });
  }

  // Adds many items to a purchase at once, each with the quantity sent
  bulkCreateItems(
    id: string,
    dto: BulkCreatePurchaseItemsDto,
  ): Promise<CreateResponseDto<CreatedPurchaseItemsResponseDto>> {
    this.logger.log(`site.purchases.items.bulkCreate — id: ${id}, ${dto.items.length} items`);
    return this.nats.send('commerce', 'site.purchases.items.bulkCreate', { id, ...dto });
  }

  // Creates a draft legal-entity quotation from a supplier for the purchase's items
  requestQuotation(
    id: string,
    dto: RequestPurchaseQuotationDto,
  ): Promise<CreateResponseDto<RequestedPurchaseQuotationResponseDto>> {
    this.logger.log(`site.purchases.quotations.request — id: ${id}, supplierId: ${dto.supplierId}`);
    return this.nats.send('commerce', 'site.purchases.quotations.request', { id, ...dto });
  }

  // Allocates part of an unreleased item to a supplier
  createAllocation(
    id: string,
    dto: CreatePurchaseAllocationDto,
  ): Promise<CreateResponseDto<CreatedPurchaseAllocationResponseDto>> {
    this.logger.log(
      `site.purchases.items.allocations.create — id: ${id}, purchaseItemId: ${dto.purchaseItemId}, supplierId: ${dto.supplierId}`,
    );
    return this.nats.send('commerce', 'site.purchases.items.allocations.create', { id, ...dto });
  }

  // Allocates items from posted quotation lines
  createAllocationsFromQuotation(
    id: string,
    dto: CreatePurchaseAllocationsFromQuotationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `site.purchases.items.allocations.createFromQuotation — id: ${id}, quotation: ${dto.supplierQuotationId ?? 'lines'}`,
    );
    return this.nats.send('commerce', 'site.purchases.items.allocations.createFromQuotation', { id, ...dto });
  }

  // Drafts a supplier invoice for the received, uninvoiced goods of the supplier's POs invoiced on their own
  createSupplierInvoice(
    dto: CreatePurchaseSupplierInvoiceDto,
  ): Promise<CreateResponseDto<CreatedPurchaseSupplierInvoiceResponseDto>> {
    this.logger.log(
      `site.purchases.supplierInvoices.create — supplierId: ${dto.supplierId}, invoice: ${dto.invoiceNumber}`,
    );
    return this.nats.send('commerce', 'site.purchases.supplierInvoices.create', dto);
  }

  // Drafts a Receive with Invoice: the inbound deliveries, goods receipts and supplier invoice of the supplier's invoice
  createReceiveWithInvoice(
    dto: ReceiveWithInvoiceDto,
  ): Promise<CreateResponseDto<CreatedPurchaseSupplierInvoiceResponseDto>> {
    this.logger.log(
      `site.purchases.receiveWithInvoices.create — supplierId: ${dto.supplierId}, invoice: ${dto.invoiceNumber}, lines: ${dto.lines.length}`,
    );
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.create', dto);
  }

  // Drafts a direct receipt of what a supplier delivered against released allocations across the site's open purchases
  createDirectReceipt(dto: CreateDirectReceiptDto): Promise<CreateResponseDto<CreatedGoodsReceiptResponseDto>> {
    this.logger.log(`site.purchases.directReceipts.create — supplierId: ${dto.supplierId}, lines: ${dto.lines.length}`);
    return this.nats.send('commerce', 'site.purchases.directReceipts.create', dto);
  }

  // Changes an open purchase's notes
  changeNotes(id: string, dto: ChangePurchaseNotesDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.changeNotes — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.changeNotes', { id, ...dto });
  }

  // Requires quotations on a purchase none of whose items is released yet
  enableQuotations(id: string, dto: EnablePurchaseQuotationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.enableQuotations — id: ${id}, minQuotations: ${dto.minQuotations}`);
    return this.nats.send('commerce', 'site.purchases.enableQuotations', { id, ...dto });
  }

  // Stops requiring quotations on an open purchase, with why
  disableQuotations(id: string, dto: DisablePurchaseQuotationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.disableQuotations — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.disableQuotations', { id, ...dto });
  }

  // Changes how many posted quotations each item needs before it is released
  changeMinQuotations(id: string, dto: ChangePurchaseMinQuotationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.changeMinQuotations — id: ${id}, minQuotations: ${dto.minQuotations}`);
    return this.nats.send('commerce', 'site.purchases.changeMinQuotations', { id, ...dto });
  }

  // Changes an item
  updateItem(id: string, itemId: string, dto: UpdatePurchaseItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.update — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'site.purchases.items.update', { id, itemId, ...dto });
  }

  // Changes an allocation
  updateAllocation(id: string, allocationId: string, dto: UpdatePurchaseAllocationDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.allocations.update — id: ${id}, allocationId: ${allocationId}`);
    return this.nats.send('commerce', 'site.purchases.items.allocations.update', { id, allocationId, ...dto });
  }

  // Replaces a draft Receive with Invoice
  updateReceiveWithInvoice(invoiceId: string, dto: ReceiveWithInvoiceDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.receiveWithInvoices.update — invoiceId: ${invoiceId}, lines: ${dto.lines.length}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.update', { invoiceId, ...dto });
  }

  // Cancels a purchase with a reason, taking what it has on POs off them
  cancel(id: string, dto: CancelPurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.cancel — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.cancel', { id, ...dto });
  }
  // Closes a purchase for receiving: what is still open on its POs comes off them and nothing more is expected
  close(id: string, dto: ClosePurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.close — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.close', { id, ...dto });
  }

  // Releases fully allocated items for ordering, joining their suppliers' open draft POs
  releaseItems(id: string, dto: ReleasePurchaseItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.release — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'site.purchases.items.release', { id, ...dto });
  }

  // Takes released items back to allocating while nothing of them is past a draft PO
  unreleaseItems(id: string, dto: PurchaseItemIdsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.unrelease — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'site.purchases.items.unrelease', { id, ...dto });
  }

  // Releases items across the site's Open purchases from the item list, each purchase's items as one release
  releaseListedItems(dto: ReleaseListedPurchaseItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.itemList.release — ${dto.purchaseItemIds.length} items`);
    return this.nats.send('commerce', 'site.purchases.itemList.release', dto);
  }

  // Puts released allocations picked on the item list onto their suppliers' open draft POs
  orderListedItems(dto: OrderPurchaseAllocationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.itemList.order — ${dto.allocationIds.length} allocations`);
    return this.nats.send('commerce', 'site.purchases.itemList.order', dto);
  }

  // Posts a draft Receive with Invoice's goods receipts and its supplier invoice
  postReceiveWithInvoice(invoiceId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.receiveWithInvoices.post — invoiceId: ${invoiceId}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.post', { invoiceId });
  }

  // Returns one purchase, its site named
  async findById(id: string, orgId: string): Promise<PurchaseDetailResponseDto> {
    this.logger.log(`site.purchases.findById — id: ${id}`);
    const purchase = await this.nats.send<UnnamedPurchase>('commerce', 'site.purchases.findById', { id });
    return this.purchaseNames.withSiteName(orgId, purchase);
  }

  // Returns a Receive with Invoice with its lines, purchases, receipts and holds
  findReceiveWithInvoiceById(invoiceId: string): Promise<ReceiveWithInvoiceDetailResponseDto> {
    this.logger.log(`site.purchases.receiveWithInvoices.findById — invoiceId: ${invoiceId}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.findById', { invoiceId });
  }
  // Returns one purchase item as its own page shows it
  findItemById(id: string, itemId: string): Promise<PurchaseItemViewResponseDto> {
    this.logger.log(`site.purchases.items.findById — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'site.purchases.items.findById', { id, itemId });
  }

  // Returns the site's purchases for the data table with their site named
  async findForTable(userId: string, orgId: string): Promise<PurchaseTableResponseDto> {
    this.logger.log('site.purchases.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-site-purchases');
    const { result, count } = await this.nats.send<{
      result: Omit<PurchaseTableRowResponseDto, 'siteName' | 'siteCode'>[];
      count: number;
    }>('commerce', 'site.purchases.table', state);
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns one page of the item list with server-stored table state, each row's site named
  async findItemListTable(userId: string, orgId: string): Promise<PurchaseItemListTableResponseDto> {
    this.logger.log('site.purchases.itemList.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-site-purchase-items');
    const { result, count } = await this.nats.send<{
      result: Omit<PurchaseItemListRowResponseDto, 'siteName' | 'siteCode'>[];
      count: number;
    }>('commerce', 'site.purchases.itemList.table', state);
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }
  // Returns one page of a purchase's items with how far each has got, with server-stored table state
  async findItemsTable(id: string, userId: string): Promise<PurchaseItemTableResponseDto> {
    this.logger.log(`site.purchases.items.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-purchase-${id}-items`,
    );
    const { result, count } = await this.nats.send<Omit<PurchaseItemTableResponseDto, 'state' | 'activeViewId'>>(
      'commerce',
      'site.purchases.items.table',
      { id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns one page of the items the purchase's site carries that it does not hold yet, with server-stored table state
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

  // Returns one page of a purchase's items with the quotation lines quoting each, with server-stored table state
  async findItemComparisonTable(id: string, userId: string): Promise<PurchaseItemComparisonTableResponseDto> {
    this.logger.log(`site.purchases.items.findComparison — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-purchase-${id}-comparison`,
    );
    const { result, count } = await this.nats.send<
      Omit<PurchaseItemComparisonTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'site.purchases.items.findComparison', { id, ...state });
    return { result, count, state, activeViewId };
  }
  // Returns one page of a purchase item's allocations, with server-stored table state
  async findItemAllocationsTable(
    id: string,
    itemId: string,
    userId: string,
  ): Promise<PurchaseItemAllocationTableResponseDto> {
    this.logger.log(`site.purchases.items.allocations.table — id: ${id}, itemId: ${itemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-purchase-${id}-item-${itemId}-allocations`,
    );
    const { result, count } = await this.nats.send<
      Omit<PurchaseItemAllocationTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'site.purchases.items.allocations.table', { id, itemId, ...state });
    return { result, count, state, activeViewId };
  }

  // Returns one page of the quotation lines quoting a purchase item, the cheapest marked, with server-stored table state
  async findItemQuotesTable(id: string, itemId: string, userId: string): Promise<PurchaseItemQuoteTableResponseDto> {
    this.logger.log(`site.purchases.quotations.itemTable — id: ${id}, itemId: ${itemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-purchase-${id}-item-${itemId}-quotes`,
    );
    const { result, count } = await this.nats.send<Omit<PurchaseItemQuoteTableResponseDto, 'state' | 'activeViewId'>>(
      'commerce',
      'site.purchases.quotations.itemTable',
      { id, itemId, ...state },
    );
    return { result, count, state, activeViewId };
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

  // Returns one page of the quotations linked to a purchase, each owner named, with server-stored table state
  async findQuotationsTable(id: string, userId: string, orgId: string): Promise<PurchaseQuotationTableResponseDto> {
    this.logger.log(`site.purchases.quotations.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-site-purchase-${id}-quotations`,
    );
    const { result, count } = await this.nats.send<{
      result: Omit<PurchaseQuotationResponseDto, 'ownerName'>[];
      count: number;
    }>('commerce', 'site.purchases.quotations.table', { id, ...state });
    return { result: await this.ownerNames.resolve(orgId, result), count, state, activeViewId };
  }

  // Counts a purchase's item lines, the suppliers its items are allocated to and its requested quotations
  findCounts(id: string): Promise<PurchaseCountsResponseDto> {
    this.logger.log(`site.purchases.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.findCounts', { id });
  }

  // Returns how far a purchase's items have got and where it stands as a whole
  findProgress(id: string): Promise<PurchaseProgressSummaryResponseDto> {
    this.logger.log(`site.purchases.findProgress — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.findProgress', { id });
  }

  // Returns the actions a purchase offers and why the others are blocked
  findActions(id: string): Promise<PurchaseActionsResponseDto> {
    this.logger.log(`site.purchases.findActions — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.findActions', { id });
  }

  // Counts a purchase's items in each bucket of the items table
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

  // Returns a purchase item's stock at the purchase's site, or null while the site does not carry it
  findItemSiteStock(id: string, itemId: string): Promise<PurchaseItemSiteStockResponseDto | null> {
    this.logger.log(`site.purchases.items.findSiteStock — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'site.purchases.items.findSiteStock', { id, itemId });
  }

  // Previews releasing items: the draft POs it joins or opens, the rates it needs and what keeps each item back
  findReleasePreview(id: string, dto: PurchaseItemIdsDto): Promise<PurchaseReleasePreviewResponseDto> {
    this.logger.log(`site.purchases.items.releasePreview — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'site.purchases.items.releasePreview', { id, ...dto });
  }

  // Returns one row per supplier a purchase's items are allocated to, with how far its allocations got and its POs
  findSuppliers(id: string): Promise<PurchaseSupplierSummaryResponseDto[]> {
    this.logger.log(`site.purchases.suppliers — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.suppliers', { id });
  }

  // Returns the documents of each supplier on a purchase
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

  // Returns the purchasing rules the legal entity set for the session site
  findSettings(): Promise<PurchaseSettingsResponseDto> {
    this.logger.log('site.purchases.settings.findForSite');
    return this.nats.send('commerce', 'site.purchases.settings.findForSite', {});
  }

  // Deletes an open purchase none of whose items is released
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.delete — id: ${id}`);
    return this.nats.send('commerce', 'site.purchases.delete', { id });
  }

  // Removes an item
  deleteItem(id: string, itemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.delete — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'site.purchases.items.delete', { id, itemId });
  }

  // Removes many items from a purchase at once
  bulkDeleteItems(id: string, dto: BulkDeletePurchaseItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.bulkDelete — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'site.purchases.items.bulkDelete', { id, ...dto });
  }

  // Removes an allocation of an unreleased item
  deleteAllocation(id: string, allocationId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.allocations.delete — id: ${id}, allocationId: ${allocationId}`);
    return this.nats.send('commerce', 'site.purchases.items.allocations.delete', { id, allocationId });
  }

  // Discards a draft Receive with Invoice and the documents it drafted
  discardReceiveWithInvoice(invoiceId: string): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.receiveWithInvoices.discard — invoiceId: ${invoiceId}`);
    return this.nats.send('commerce', 'site.purchases.receiveWithInvoices.discard', { invoiceId });
  }
}
