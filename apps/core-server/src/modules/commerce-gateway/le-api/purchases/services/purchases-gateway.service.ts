import type { CreatedGoodsReceiptResponseDto } from '@commerce/goods-receipts/dto/response/created-goods-receipt-response.dto';
import type { BulkCreatePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-create-purchase-items.dto';
import type { BulkDeletePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-delete-purchase-items.dto';
import type { CancelPurchaseDto } from '@commerce/purchases/dto/request/cancel-purchase.dto';
import type { ChangePurchaseMinQuotationsDto } from '@commerce/purchases/dto/request/change-purchase-min-quotations.dto';
import type { ChangePurchaseNotesDto } from '@commerce/purchases/dto/request/change-purchase-notes.dto';
import type { ClosePurchaseDto } from '@commerce/purchases/dto/request/close-purchase.dto';
import type { CreatePurchaseAllocationDto } from '@commerce/purchases/dto/request/create-purchase-allocation.dto';
import type { CreatePurchaseAllocationsFromQuotationDto } from '@commerce/purchases/dto/request/create-purchase-allocations-from-quotation.dto';
import type { CreatePurchaseItemDto } from '@commerce/purchases/dto/request/create-purchase-item.dto';
import type { DirectReceiptOpenLinesQueryDto } from '@commerce/purchases/dto/request/direct-receipt-open-lines-query.dto';
import type { DisablePurchaseQuotationsDto } from '@commerce/purchases/dto/request/disable-purchase-quotations.dto';
import type { EnablePurchaseQuotationsDto } from '@commerce/purchases/dto/request/enable-purchase-quotations.dto';
import type { LeCreateDirectReceiptDto } from '@commerce/purchases/dto/request/le-create-direct-receipt.dto';
import type { LeCreatePurchaseDto } from '@commerce/purchases/dto/request/le-create-purchase.dto';
import type { LeCreatePurchaseSupplierInvoiceDto } from '@commerce/purchases/dto/request/le-create-purchase-supplier-invoice.dto';
import type { LeCreateReceiveWithInvoiceDto } from '@commerce/purchases/dto/request/le-create-receive-with-invoice.dto';
import type { LeReceiveWithInvoiceDto } from '@commerce/purchases/dto/request/le-receive-with-invoice.dto';
import type { OrderPurchaseAllocationsDto } from '@commerce/purchases/dto/request/order-purchase-allocations.dto';
import type { PurchaseItemIdsDto } from '@commerce/purchases/dto/request/purchase-item-ids.dto';
import type { ReceiveWithInvoiceOpenLinesQueryDto } from '@commerce/purchases/dto/request/receive-with-invoice-open-lines-query.dto';
import type { ReleaseListedPurchaseItemsDto } from '@commerce/purchases/dto/request/release-listed-purchase-items.dto';
import type { ReleasePurchaseItemsDto } from '@commerce/purchases/dto/request/release-purchase-items.dto';
import type { RequestPurchaseQuotationDto } from '@commerce/purchases/dto/request/request-purchase-quotation.dto';
import type { UpdatePurchaseAllocationDto } from '@commerce/purchases/dto/request/update-purchase-allocation.dto';
import type { UpdatePurchaseItemDto } from '@commerce/purchases/dto/request/update-purchase-item.dto';
import type { UpdatePurchaseSettingsDto } from '@commerce/purchases/dto/request/update-purchase-settings.dto';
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
import type {
  PurchaseSettingsResponseDto,
  PurchaseSettingsRowResponseDto,
} from '@commerce/purchases/dto/response/purchase-settings-response.dto';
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
import { SiteDomainService } from '@domain/site/services/site.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

@Injectable()
export class LePurchasesGatewayService {
  private readonly logger = new Logger(LePurchasesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
    private readonly purchaseNames: PurchaseNamesService,
    private readonly siteService: SiteDomainService,
  ) {}

  // Creates a purchase at one of the legal entity's sites
  create(dto: LeCreatePurchaseDto): Promise<CreateResponseDto<CreatedPurchaseResponseDto>> {
    this.logger.log(`le.purchases.create — site: ${dto.siteId}`);
    return this.nats.send('commerce', 'le.purchases.create', dto);
  }

  // Adds an item the purchase does not have yet
  createItem(id: string, dto: CreatePurchaseItemDto): Promise<CreateResponseDto<CreatedPurchaseItemResponseDto>> {
    this.logger.log(`le.purchases.items.create — id: ${id}, inventoryItemId: ${dto.inventoryItemId}`);
    return this.nats.send('commerce', 'le.purchases.items.create', { id, ...dto });
  }

  // Adds many items to a purchase at once, each with the quantity sent
  bulkCreateItems(
    id: string,
    dto: BulkCreatePurchaseItemsDto,
  ): Promise<CreateResponseDto<CreatedPurchaseItemsResponseDto>> {
    this.logger.log(`le.purchases.items.bulkCreate — id: ${id}, ${dto.items.length} items`);
    return this.nats.send('commerce', 'le.purchases.items.bulkCreate', { id, ...dto });
  }

  // Creates a draft legal-entity quotation from a supplier for the purchase's items
  requestQuotation(
    id: string,
    dto: RequestPurchaseQuotationDto,
  ): Promise<CreateResponseDto<RequestedPurchaseQuotationResponseDto>> {
    this.logger.log(`le.purchases.quotations.request — id: ${id}, supplierId: ${dto.supplierId}`);
    return this.nats.send('commerce', 'le.purchases.quotations.request', { id, ...dto });
  }

  // Allocates part of an unreleased item to a supplier
  createAllocation(
    id: string,
    dto: CreatePurchaseAllocationDto,
  ): Promise<CreateResponseDto<CreatedPurchaseAllocationResponseDto>> {
    this.logger.log(
      `le.purchases.items.allocations.create — id: ${id}, purchaseItemId: ${dto.purchaseItemId}, supplierId: ${dto.supplierId}`,
    );
    return this.nats.send('commerce', 'le.purchases.items.allocations.create', { id, ...dto });
  }

  // Allocates items from posted quotation lines
  createAllocationsFromQuotation(
    id: string,
    dto: CreatePurchaseAllocationsFromQuotationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `le.purchases.items.allocations.createFromQuotation — id: ${id}, quotation: ${dto.supplierQuotationId ?? 'lines'}`,
    );
    return this.nats.send('commerce', 'le.purchases.items.allocations.createFromQuotation', { id, ...dto });
  }

  // Drafts a supplier invoice for the received, uninvoiced goods of the supplier's POs invoiced on their own at one of the legal
  // entity's sites
  createSupplierInvoice(
    dto: LeCreatePurchaseSupplierInvoiceDto,
  ): Promise<CreateResponseDto<CreatedPurchaseSupplierInvoiceResponseDto>> {
    this.logger.log(
      `le.purchases.supplierInvoices.create — site: ${dto.siteId}, supplierId: ${dto.supplierId}, invoice: ${dto.invoiceNumber}`,
    );
    return this.nats.send('commerce', 'le.purchases.supplierInvoices.create', dto);
  }

  // Drafts a Receive with Invoice at one of the legal entity's sites: the inbound deliveries, goods receipts and supplier invoice it records
  createReceiveWithInvoice(
    dto: LeCreateReceiveWithInvoiceDto,
  ): Promise<CreateResponseDto<CreatedPurchaseSupplierInvoiceResponseDto>> {
    this.logger.log(
      `le.purchases.receiveWithInvoices.create — site: ${dto.siteId}, supplierId: ${dto.supplierId}, invoice: ${dto.invoiceNumber}, lines: ${dto.lines.length}`,
    );
    return this.nats.send('commerce', 'le.purchases.receiveWithInvoices.create', dto);
  }

  // Drafts a direct receipt at one of the legal entity's sites of what a supplier delivered against released allocations
  createDirectReceipt(dto: LeCreateDirectReceiptDto): Promise<CreateResponseDto<CreatedGoodsReceiptResponseDto>> {
    this.logger.log(
      `le.purchases.directReceipts.create — site: ${dto.siteId}, supplierId: ${dto.supplierId}, lines: ${dto.lines.length}`,
    );
    return this.nats.send('commerce', 'le.purchases.directReceipts.create', dto);
  }

  // Changes an open purchase's notes
  changeNotes(id: string, dto: ChangePurchaseNotesDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.changeNotes — id: ${id}`);
    return this.nats.send('commerce', 'le.purchases.changeNotes', { id, ...dto });
  }

  // Requires quotations on a purchase none of whose items is released yet
  enableQuotations(id: string, dto: EnablePurchaseQuotationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.enableQuotations — id: ${id}, minQuotations: ${dto.minQuotations}`);
    return this.nats.send('commerce', 'le.purchases.enableQuotations', { id, ...dto });
  }

  // Stops requiring quotations on an open purchase, with why
  disableQuotations(id: string, dto: DisablePurchaseQuotationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.disableQuotations — id: ${id}`);
    return this.nats.send('commerce', 'le.purchases.disableQuotations', { id, ...dto });
  }

  // Changes how many posted quotations each item needs before it is released
  changeMinQuotations(id: string, dto: ChangePurchaseMinQuotationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.changeMinQuotations — id: ${id}, minQuotations: ${dto.minQuotations}`);
    return this.nats.send('commerce', 'le.purchases.changeMinQuotations', { id, ...dto });
  }

  // Changes an item
  updateItem(id: string, itemId: string, dto: UpdatePurchaseItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.items.update — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'le.purchases.items.update', { id, itemId, ...dto });
  }

  // Changes an allocation
  updateAllocation(id: string, allocationId: string, dto: UpdatePurchaseAllocationDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.items.allocations.update — id: ${id}, allocationId: ${allocationId}`);
    return this.nats.send('commerce', 'le.purchases.items.allocations.update', { id, allocationId, ...dto });
  }

  // Replaces a draft Receive with Invoice, at the site it was drafted for
  updateReceiveWithInvoice(invoiceId: string, dto: LeReceiveWithInvoiceDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.receiveWithInvoices.update — invoiceId: ${invoiceId}, lines: ${dto.lines.length}`);
    return this.nats.send('commerce', 'le.purchases.receiveWithInvoices.update', { invoiceId, ...dto });
  }

  // Sets one of the legal entity's sites' purchasing rules
  updateSettings(siteId: string, dto: UpdatePurchaseSettingsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.settings.update — siteId: ${siteId}`);
    return this.nats.send('commerce', 'le.purchases.settings.update', { siteId, ...dto });
  }

  // Cancels a purchase with a reason, taking what it has on POs off them
  cancel(id: string, dto: CancelPurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.cancel — id: ${id}`);
    return this.nats.send('commerce', 'le.purchases.cancel', { id, ...dto });
  }
  // Closes a purchase for receiving: what is still open on its POs comes off them and nothing more is expected
  close(id: string, dto: ClosePurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.close — id: ${id}`);
    return this.nats.send('commerce', 'le.purchases.close', { id, ...dto });
  }

  // Releases fully allocated items for ordering, joining their suppliers' open draft POs
  releaseItems(id: string, dto: ReleasePurchaseItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.items.release — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'le.purchases.items.release', { id, ...dto });
  }

  // Takes released items back to allocating while nothing of them is past a draft PO
  unreleaseItems(id: string, dto: PurchaseItemIdsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.items.unrelease — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'le.purchases.items.unrelease', { id, ...dto });
  }

  // Releases items across the legal entity's Open purchases from the item list, each purchase's items as one release
  releaseListedItems(dto: ReleaseListedPurchaseItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.itemList.release — ${dto.purchaseItemIds.length} items`);
    return this.nats.send('commerce', 'le.purchases.itemList.release', dto);
  }

  // Puts released allocations picked on the item list onto their suppliers' open draft POs
  orderListedItems(dto: OrderPurchaseAllocationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.itemList.order — ${dto.allocationIds.length} allocations`);
    return this.nats.send('commerce', 'le.purchases.itemList.order', dto);
  }

  // Posts a draft Receive with Invoice's goods receipts and its supplier invoice in the legal entity's currency
  postReceiveWithInvoice(invoiceId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.receiveWithInvoices.post — invoiceId: ${invoiceId}`);
    return this.nats.send('commerce', 'le.purchases.receiveWithInvoices.post', { invoiceId });
  }

  // Returns one purchase, its site named
  async findById(id: string, orgId: string): Promise<PurchaseDetailResponseDto> {
    this.logger.log(`le.purchases.findById — id: ${id}`);
    const purchase = await this.nats.send<UnnamedPurchase>('commerce', 'le.purchases.findById', { id });
    return this.purchaseNames.withSiteName(orgId, purchase);
  }

  // Returns a Receive with Invoice with its lines, purchases, receipts and holds
  findReceiveWithInvoiceById(invoiceId: string): Promise<ReceiveWithInvoiceDetailResponseDto> {
    this.logger.log(`le.purchases.receiveWithInvoices.findById — invoiceId: ${invoiceId}`);
    return this.nats.send('commerce', 'le.purchases.receiveWithInvoices.findById', { invoiceId });
  }
  // Returns one purchase item as its own page shows it
  findItemById(id: string, itemId: string): Promise<PurchaseItemViewResponseDto> {
    this.logger.log(`le.purchases.items.findById — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'le.purchases.items.findById', { id, itemId });
  }

  // Returns the purchases of the legal entity's site chosen in the context bar, with their site named
  async findForTable(userId: string, orgId: string): Promise<PurchaseTableResponseDto> {
    this.logger.log('le.purchases.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-le-purchases');
    const { result, count } = await this.nats.send<{
      result: Omit<PurchaseTableRowResponseDto, 'siteName' | 'siteCode'>[];
      count: number;
    }>('commerce', 'le.purchases.table', state);
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns one page of the item list with server-stored table state, each row's site named
  async findItemListTable(userId: string, orgId: string): Promise<PurchaseItemListTableResponseDto> {
    this.logger.log('le.purchases.itemList.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-le-purchase-items');
    const { result, count } = await this.nats.send<{
      result: Omit<PurchaseItemListRowResponseDto, 'siteName' | 'siteCode'>[];
      count: number;
    }>('commerce', 'le.purchases.itemList.table', state);
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }
  // Returns one page of a purchase's items with how far each has got, with server-stored table state
  async findItemsTable(id: string, userId: string): Promise<PurchaseItemTableResponseDto> {
    this.logger.log(`le.purchases.items.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-le-purchase-${id}-items`,
    );
    const { result, count } = await this.nats.send<Omit<PurchaseItemTableResponseDto, 'state' | 'activeViewId'>>(
      'commerce',
      'le.purchases.items.table',
      { id, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Returns one page of the items the purchase's site carries that it does not hold yet, with server-stored table state
  async findItemCandidatesTable(id: string, userId: string): Promise<PurchaseItemCandidateTableResponseDto> {
    this.logger.log(`le.purchases.items.candidatesTable — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-le-purchase-add-items',
    );
    const { result, count } = await this.nats.send<
      Omit<PurchaseItemCandidateTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'le.purchases.items.candidatesTable', { id, ...state });
    return { result, count, state, activeViewId };
  }

  // Returns one page of a purchase's items with the quotation lines quoting each, with server-stored table state
  async findItemComparisonTable(id: string, userId: string): Promise<PurchaseItemComparisonTableResponseDto> {
    this.logger.log(`le.purchases.items.findComparison — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-le-purchase-${id}-comparison`,
    );
    const { result, count } = await this.nats.send<
      Omit<PurchaseItemComparisonTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'le.purchases.items.findComparison', { id, ...state });
    return { result, count, state, activeViewId };
  }
  // Returns one page of a purchase item's allocations, with server-stored table state
  async findItemAllocationsTable(
    id: string,
    itemId: string,
    userId: string,
  ): Promise<PurchaseItemAllocationTableResponseDto> {
    this.logger.log(`le.purchases.items.allocations.table — id: ${id}, itemId: ${itemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-le-purchase-${id}-item-${itemId}-allocations`,
    );
    const { result, count } = await this.nats.send<
      Omit<PurchaseItemAllocationTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'le.purchases.items.allocations.table', { id, itemId, ...state });
    return { result, count, state, activeViewId };
  }

  // Returns one page of the quotation lines quoting a purchase item, the cheapest marked, with server-stored table state
  async findItemQuotesTable(id: string, itemId: string, userId: string): Promise<PurchaseItemQuoteTableResponseDto> {
    this.logger.log(`le.purchases.quotations.itemTable — id: ${id}, itemId: ${itemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-le-purchase-${id}-item-${itemId}-quotes`,
    );
    const { result, count } = await this.nats.send<Omit<PurchaseItemQuoteTableResponseDto, 'state' | 'activeViewId'>>(
      'commerce',
      'le.purchases.quotations.itemTable',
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
    this.logger.log(`le.purchases.items.documents.table — id: ${id}, itemId: ${itemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-le-purchase-${id}-item-${itemId}-documents`,
    );
    const { result, count } = await this.nats.send<
      Omit<PurchaseItemDocumentTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'le.purchases.items.documents.table', { id, itemId, ...state });
    return { result, count, state, activeViewId };
  }

  // Returns one page of the quotations linked to a purchase, each owner named, with server-stored table state
  async findQuotationsTable(id: string, userId: string, orgId: string): Promise<PurchaseQuotationTableResponseDto> {
    this.logger.log(`le.purchases.quotations.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-le-purchase-${id}-quotations`,
    );
    const { result, count } = await this.nats.send<{
      result: Omit<PurchaseQuotationResponseDto, 'ownerName'>[];
      count: number;
    }>('commerce', 'le.purchases.quotations.table', { id, ...state });
    return { result: await this.ownerNames.resolve(orgId, result), count, state, activeViewId };
  }

  // Counts a purchase's item lines, the suppliers its items are allocated to and its requested quotations
  findCounts(id: string): Promise<PurchaseCountsResponseDto> {
    this.logger.log(`le.purchases.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'le.purchases.findCounts', { id });
  }

  // Returns how far a purchase's items have got and where it stands as a whole
  findProgress(id: string): Promise<PurchaseProgressSummaryResponseDto> {
    this.logger.log(`le.purchases.findProgress — id: ${id}`);
    return this.nats.send('commerce', 'le.purchases.findProgress', { id });
  }

  // Returns the actions a purchase offers and why the others are blocked
  findActions(id: string): Promise<PurchaseActionsResponseDto> {
    this.logger.log(`le.purchases.findActions — id: ${id}`);
    return this.nats.send('commerce', 'le.purchases.findActions', { id });
  }

  // Counts a purchase's items in each bucket of the items table
  findItemFacets(id: string): Promise<PurchaseItemFacetsResponseDto> {
    this.logger.log(`le.purchases.items.findFacets — id: ${id}`);
    return this.nats.send('commerce', 'le.purchases.items.findFacets', { id });
  }
  // Counts what a purchase item's page lists
  findItemCounts(id: string, itemId: string): Promise<PurchaseItemCountsResponseDto> {
    this.logger.log(`le.purchases.items.findCounts — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'le.purchases.items.findCounts', { id, itemId });
  }

  // Returns how far a purchase item has got, in all and per supplier
  findItemProgress(id: string, itemId: string): Promise<PurchaseItemProgressResponseDto> {
    this.logger.log(`le.purchases.items.findProgress — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'le.purchases.items.findProgress', { id, itemId });
  }

  // Returns a purchase item's stock at the purchase's site, or null while the site does not carry it
  findItemSiteStock(id: string, itemId: string): Promise<PurchaseItemSiteStockResponseDto | null> {
    this.logger.log(`le.purchases.items.findSiteStock — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'le.purchases.items.findSiteStock', { id, itemId });
  }

  // Previews releasing items: the draft POs it joins or opens, the rates it needs and what keeps each item back
  findReleasePreview(id: string, dto: PurchaseItemIdsDto): Promise<PurchaseReleasePreviewResponseDto> {
    this.logger.log(`le.purchases.items.releasePreview — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'le.purchases.items.releasePreview', { id, ...dto });
  }

  // Returns one row per supplier a purchase's items are allocated to, with how far its allocations got and its POs
  findSuppliers(id: string): Promise<PurchaseSupplierSummaryResponseDto[]> {
    this.logger.log(`le.purchases.suppliers — id: ${id}`);
    return this.nats.send('commerce', 'le.purchases.suppliers', { id });
  }

  // Returns the documents of each supplier on a purchase
  findDocuments(id: string): Promise<PurchaseSupplierDocumentsResponseDto[]> {
    this.logger.log(`le.purchases.suppliers.findDocuments — id: ${id}`);
    return this.nats.send('commerce', 'le.purchases.suppliers.findDocuments', { id });
  }

  // Returns the supplier's allocations and order lines still open to receive and invoice at once at one of the legal entity's sites
  findReceiveWithInvoiceOpenLines(
    siteId: string,
    query: ReceiveWithInvoiceOpenLinesQueryDto,
  ): Promise<ReceiveWithInvoiceOpenLineResponseDto[]> {
    this.logger.log(`le.purchases.receiveWithInvoices.openLines — site: ${siteId}, supplierId: ${query.supplierId}`);
    return this.nats.send('commerce', 'le.purchases.receiveWithInvoices.openLines', { ...query, siteId });
  }

  // Returns the supplier's released allocations a direct receipt may still receive at one of the legal entity's sites
  findDirectReceiptOpenLines(
    siteId: string,
    query: DirectReceiptOpenLinesQueryDto,
  ): Promise<DirectReceiptOpenLineResponseDto[]> {
    this.logger.log(`le.purchases.directReceipts.openLines — site: ${siteId}, supplierId: ${query.supplierId}`);
    return this.nats.send('commerce', 'le.purchases.directReceipts.openLines', { ...query, siteId });
  }

  // Returns every site of the legal entity with its purchasing rules; sites live in core, the rules in commerce
  async findSettings(orgId: string, legalEntityId: string | undefined): Promise<PurchaseSettingsRowResponseDto[]> {
    this.logger.log('le.purchases.settings.findForSites');
    const sites = await this.siteService.findByLegalEntityOrdered(
      orgId,
      LePurchasesGatewayService.requireLegalEntity(legalEntityId),
    );
    const settings = await this.nats.send<PurchaseSettingsResponseDto[]>(
      'commerce',
      'le.purchases.settings.findForSites',
      {
        siteIds: sites.map((site) => site.id),
      },
    );
    const bySite = new Map(settings.map((row) => [row.siteId, row]));
    return sites.flatMap((site) => {
      const row = bySite.get(site.id);
      return row ? [{ ...row, siteName: site.name, siteCode: site.code }] : [];
    });
  }

  // Deletes an open purchase none of whose items is released
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.delete — id: ${id}`);
    return this.nats.send('commerce', 'le.purchases.delete', { id });
  }

  // Removes an item
  deleteItem(id: string, itemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.items.delete — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'le.purchases.items.delete', { id, itemId });
  }

  // Removes many items from a purchase at once
  bulkDeleteItems(id: string, dto: BulkDeletePurchaseItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.items.bulkDelete — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'le.purchases.items.bulkDelete', { id, ...dto });
  }

  // Removes an allocation of an unreleased item
  deleteAllocation(id: string, allocationId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.items.allocations.delete — id: ${id}, allocationId: ${allocationId}`);
    return this.nats.send('commerce', 'le.purchases.items.allocations.delete', { id, allocationId });
  }

  // Discards a draft Receive with Invoice and the documents it drafted
  discardReceiveWithInvoice(invoiceId: string): Promise<SuccessResponseDto> {
    this.logger.log(`le.purchases.receiveWithInvoices.discard — invoiceId: ${invoiceId}`);
    return this.nats.send('commerce', 'le.purchases.receiveWithInvoices.discard', { invoiceId });
  }

  // Returns the request's legal entity, rejecting a request outside a legal entity workspace
  private static requireLegalEntity(legalEntityId: string | undefined): string {
    if (legalEntityId) return legalEntityId;
    throw new BadRequestException({
      label: 'Missing Legal Entity Context',
      detail: "A legal entity workspace is required to manage its sites' purchasing rules.",
    });
  }
}
