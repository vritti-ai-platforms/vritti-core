import type { ActivityCalendarQueryDto } from '@commerce/activities/dto/request/activity-calendar-query.dto';
import type { ActivityPageQueryDto } from '@commerce/activities/dto/request/activity-page-query.dto';
import type { ActivityCalendarResponseDto } from '@commerce/activities/dto/response/activity-calendar-response.dto';
import { ActivityPageResponseDto } from '@commerce/activities/dto/response/activity-response.dto';
import { ActivitiesGatewayService } from '@commerce/activities/services/activities-gateway.service';
import { type PurchasingGroupChoiceDto } from '@commerce/inventory-item-sites/dto/request/purchasing-group-choice.dto';
import { type SetSourcingRulesRequiredDto } from '@commerce/inventory-item-sites/dto/request/set-sourcing-rules-required.dto';
import { type ItemSiteSourcingRowResponseDto } from '@commerce/inventory-item-sites/dto/response/item-site-sourcing-row-response.dto';
import { type ItemSiteSourcingTableResponseDto } from '@commerce/inventory-item-sites/dto/response/item-site-sourcing-table-response.dto';
import { type BulkCreatePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-create-purchase-items.dto';
import { type BulkDeletePurchaseItemsDto } from '@commerce/purchases/dto/request/bulk-delete-purchase-items.dto';
import { type BulkSetPurchaseItemsDefaultOrderDateDto } from '@commerce/purchases/dto/request/bulk-set-purchase-items-default-order-date.dto';
import { type BulkSetPurchaseItemsNeededByDto } from '@commerce/purchases/dto/request/bulk-set-purchase-items-needed-by.dto';
import { type CancelPurchaseDto } from '@commerce/purchases/dto/request/cancel-purchase.dto';
import { type ChangePurchaseMinQuotationsDto } from '@commerce/purchases/dto/request/change-purchase-min-quotations.dto';
import { type ChangePurchaseNotesDto } from '@commerce/purchases/dto/request/change-purchase-notes.dto';
import { type ClosePurchaseDto } from '@commerce/purchases/dto/request/close-purchase.dto';
import { type CreatePurchaseDto } from '@commerce/purchases/dto/request/create-purchase.dto';
import { type CreatePurchaseAllocationDto } from '@commerce/purchases/dto/request/create-purchase-allocation.dto';
import { type CreatePurchaseAllocationsFromPreferredDto } from '@commerce/purchases/dto/request/create-purchase-allocations-from-preferred.dto';
import { type CreatePurchaseAllocationsFromQuotationDto } from '@commerce/purchases/dto/request/create-purchase-allocations-from-quotation.dto';
import { type CreatePurchaseItemDto } from '@commerce/purchases/dto/request/create-purchase-item.dto';
import { type DisablePurchaseQuotationsDto } from '@commerce/purchases/dto/request/disable-purchase-quotations.dto';
import { type EnablePurchaseQuotationsDto } from '@commerce/purchases/dto/request/enable-purchase-quotations.dto';
import { type OrderPurchaseAllocationsDto } from '@commerce/purchases/dto/request/order-purchase-allocations.dto';
import { type PurchaseAllocationIdsDto } from '@commerce/purchases/dto/request/purchase-allocation-ids.dto';
import { type PurchaseItemIdsDto } from '@commerce/purchases/dto/request/purchase-item-ids.dto';
import { type RejectPurchaseDto } from '@commerce/purchases/dto/request/reject-purchase.dto';
import { type ReleaseListedPurchaseItemsDto } from '@commerce/purchases/dto/request/release-listed-purchase-items.dto';
import { type ReleasePurchaseAllocationsDto } from '@commerce/purchases/dto/request/release-purchase-allocations.dto';
import { type ReleasePurchaseItemsDto } from '@commerce/purchases/dto/request/release-purchase-items.dto';
import { type RequestPurchaseQuotationDto } from '@commerce/purchases/dto/request/request-purchase-quotation.dto';
import { type UpdatePurchaseAllocationDto } from '@commerce/purchases/dto/request/update-purchase-allocation.dto';
import { type UpdatePurchaseItemDto } from '@commerce/purchases/dto/request/update-purchase-item.dto';
import { type UpdatePurchaseSettingsDto } from '@commerce/purchases/dto/request/update-purchase-settings.dto';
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
import {
  type PurchaseItemListRowResponseDto,
  type PurchaseItemListTableResponseDto,
} from '@commerce/purchases/dto/response/purchase-item-list-response.dto';
import { type PurchaseItemOrderMultipleResponseDto } from '@commerce/purchases/dto/response/purchase-item-order-multiple-response.dto';
import {
  type PurchaseItemComparisonResponseDto,
  type PurchaseItemComparisonTableResponseDto,
  type PurchaseItemFacetsResponseDto,
  type PurchaseItemTableResponseDto,
  type PurchaseItemTableRowResponseDto,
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
import {
  type PurchaseQuotationResponseDto,
  type PurchaseQuotationTableResponseDto,
} from '@commerce/purchases/dto/response/purchase-quotation-response.dto';
import { type PurchaseReleasePreviewResponseDto } from '@commerce/purchases/dto/response/purchase-release-preview-response.dto';
import { type PurchaseResponseDto } from '@commerce/purchases/dto/response/purchase-response.dto';
import {
  type PurchaseSettingsResponseDto,
  type PurchaseSettingsRowResponseDto,
} from '@commerce/purchases/dto/response/purchase-settings-response.dto';
import {
  type PurchaseSupplierDocumentsResponseDto,
  type PurchaseSupplierSummaryResponseDto,
} from '@commerce/purchases/dto/response/purchase-supplier-response.dto';
import { type PurchaseTableResponseDto } from '@commerce/purchases/dto/response/purchase-table-response.dto';
import { type PurchaseTableRowResponseDto } from '@commerce/purchases/dto/response/purchase-table-row-response.dto';
import { type RequestedPurchaseQuotationResponseDto } from '@commerce/purchases/dto/response/requested-purchase-quotation-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { type CreateResponseDto, type SuccessResponseDto } from '@vritti/api-sdk/responses';
import { purchaseActivitySubject } from '@vritti/commerce-activities';
import { OwnerNameService } from '@/owner-names/owner-name.service';
import { type SiteTaxContext, SiteTaxContextService } from '@/owner-names/site-tax-context.service';

type UnnamedPurchase = Omit<PurchaseResponseDto, 'owner'>;

type UnnamedPurchaseRow = Omit<PurchaseTableRowResponseDto, 'owner'>;

type UnnamedItemRow = Omit<PurchaseItemTableRowResponseDto, 'siteName' | 'siteCode'>;

type UnnamedAllocationRow = Omit<PurchaseItemAllocationTableResponseDto['result'][number], 'supplyingSite'>;

type UnnamedComparisonRow = Omit<PurchaseItemComparisonResponseDto, 'item' | 'allocations'> & {
  item: UnnamedItemRow;
  allocations: Omit<PurchaseItemComparisonResponseDto['allocations'][number], 'supplyingSite'>[];
};

type UnnamedItemView = Omit<PurchaseItemViewResponseDto, 'siteName' | 'siteCode'>;

type UnnamedItemListRow = Omit<PurchaseItemListRowResponseDto, 'siteName' | 'siteCode'>;

type UnnamedSourcingRow = Omit<ItemSiteSourcingRowResponseDto, 'siteName' | 'siteCode'>;

@Injectable()
export class PoPurchasesGatewayService {
  private readonly logger = new Logger(PoPurchasesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly ownerNames: OwnerNameService,
    private readonly activities: ActivitiesGatewayService,
    private readonly siteTaxContexts: SiteTaxContextService,
  ) {}

  // Creates a purchase in the purchasing organization
  create(dto: CreatePurchaseDto): Promise<CreateResponseDto<CreatedPurchaseResponseDto>> {
    this.logger.log('po.purchases.create');
    return this.nats.send('commerce', 'po.purchases.create', dto);
  }

  // Adds an item for one of the purchasing organization's sites
  createItem(id: string, dto: CreatePurchaseItemDto): Promise<CreateResponseDto<CreatedPurchaseItemResponseDto>> {
    this.logger.log(
      `po.purchases.items.create — id: ${id}, siteId: ${dto.siteId}, inventoryItemId: ${dto.inventoryItemId}`,
    );
    return this.nats.send('commerce', 'po.purchases.items.create', { id, ...dto });
  }

  // Adds many items for one site to a purchase at once, each with the quantity sent
  bulkCreateItems(
    id: string,
    dto: BulkCreatePurchaseItemsDto,
  ): Promise<CreateResponseDto<CreatedPurchaseItemsResponseDto>> {
    this.logger.log(`po.purchases.items.bulkCreate — id: ${id}, siteId: ${dto.siteId}, ${dto.items.length} items`);
    return this.nats.send('commerce', 'po.purchases.items.bulkCreate', { id, ...dto });
  }

  // Creates a draft quotation from a supplier for the purchase's items
  requestQuotation(
    id: string,
    dto: RequestPurchaseQuotationDto,
  ): Promise<CreateResponseDto<RequestedPurchaseQuotationResponseDto>> {
    this.logger.log(`po.purchases.quotations.request — id: ${id}, supplierId: ${dto.supplierId}`);
    return this.nats.send('commerce', 'po.purchases.quotations.request', { id, ...dto });
  }

  // Allocates part of an unreleased item to a supplier
  async createAllocation(
    id: string,
    dto: CreatePurchaseAllocationDto,
    orgId: string,
  ): Promise<CreateResponseDto<CreatedPurchaseAllocationResponseDto>> {
    this.logger.log(
      `po.purchases.items.allocations.create — id: ${id}, purchaseItemId: ${dto.purchaseItemId}, supplierId: ${dto.supplierId}`,
    );
    return this.nats.send('commerce', 'po.purchases.items.allocations.create', {
      id,
      ...dto,
      siteTaxContexts: await this.siteTaxContextsOf(orgId, { purchaseItemIds: [dto.purchaseItemId] }),
    });
  }

  // Allocates items to their sites' preferred suppliers
  async createAllocationsFromPreferred(
    id: string,
    dto: CreatePurchaseAllocationsFromPreferredDto,
    orgId: string,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.purchases.items.allocations.createFromPreferred — id: ${id}, items: ${dto.purchaseItemIds.length}`,
    );
    return this.nats.send('commerce', 'po.purchases.items.allocations.createFromPreferred', {
      ...dto,
      id,
      siteTaxContexts: await this.siteTaxContextsOf(orgId, { purchaseItemIds: dto.purchaseItemIds }),
    });
  }

  // Allocates items from posted quotation lines
  createAllocationsFromQuotation(
    id: string,
    dto: CreatePurchaseAllocationsFromQuotationDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.purchases.items.allocations.createFromQuotation — id: ${id}, quotation: ${dto.supplierQuotationId ?? 'lines'}`,
    );
    return this.nats.send('commerce', 'po.purchases.items.allocations.createFromQuotation', { id, ...dto });
  }

  // Changes an item
  updateItem(id: string, itemId: string, dto: UpdatePurchaseItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.update — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'po.purchases.items.update', { id, itemId, ...dto });
  }

  // Changes an allocation
  updateAllocation(id: string, allocationId: string, dto: UpdatePurchaseAllocationDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.allocations.update — id: ${id}, allocationId: ${allocationId}`);
    return this.nats.send('commerce', 'po.purchases.items.allocations.update', { id, allocationId, ...dto });
  }

  // Sets or clears the default order date of many of a purchase's items at once
  bulkSetItemsDefaultOrderDate(id: string, dto: BulkSetPurchaseItemsDefaultOrderDateDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.bulkSetDefaultOrderDate — id: ${id}, ${dto.purchaseItemIds.length} items`);
    return this.nats.send('commerce', 'po.purchases.items.bulkSetDefaultOrderDate', { id, ...dto });
  }

  // Sets or clears the needed-by date of many of a purchase's items at once
  bulkSetItemsNeededBy(id: string, dto: BulkSetPurchaseItemsNeededByDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.bulkSetNeededBy — id: ${id}, ${dto.purchaseItemIds.length} items`);
    return this.nats.send('commerce', 'po.purchases.items.bulkSetNeededBy', { id, ...dto });
  }

  // Changes an open purchase's notes
  changeNotes(id: string, dto: ChangePurchaseNotesDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.changeNotes — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.changeNotes', { id, ...dto });
  }

  // Requires quotations on a purchase none of whose items is released yet
  enableQuotations(id: string, dto: EnablePurchaseQuotationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.enableQuotations — id: ${id}, minQuotations: ${dto.minQuotations}`);
    return this.nats.send('commerce', 'po.purchases.enableQuotations', { id, ...dto });
  }

  // Stops requiring quotations on an open purchase, with why
  disableQuotations(id: string, dto: DisablePurchaseQuotationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.disableQuotations — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.disableQuotations', { id, ...dto });
  }

  // Changes how many posted quotations each item needs before it is released
  changeMinQuotations(id: string, dto: ChangePurchaseMinQuotationsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.changeMinQuotations — id: ${id}, minQuotations: ${dto.minQuotations}`);
    return this.nats.send('commerce', 'po.purchases.changeMinQuotations', { id, ...dto });
  }

  // Cancels a purchase with a reason, taking what it has on POs off them
  cancel(id: string, dto: CancelPurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.cancel — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.cancel', { id, ...dto });
  }

  // Sends a draft or rejected purchase of the purchasing organization's own for approval
  submit(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.submit — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.submit', { id });
  }

  // Takes a submitted purchase of the purchasing organization's own back to a draft
  withdraw(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.withdraw — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.withdraw', { id });
  }

  // Approves a purchase, submitted or not; it is fixed for whoever raised it from then on and bought from here
  approve(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.approve — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.approve', { id });
  }

  // Sends a submitted purchase back to whoever raised it with a reason
  reject(id: string, dto: RejectPurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.reject — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.reject', { id, ...dto });
  }

  // Closes a purchase for receiving: what is still open on its POs comes off them and nothing more is expected
  close(id: string, dto: ClosePurchaseDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.close — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.close', { id, ...dto });
  }

  // Releases fully allocated items for ordering, joining their suppliers' open draft POs
  async releaseItems(id: string, dto: ReleasePurchaseItemsDto, orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.release — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'po.purchases.items.release', {
      id,
      ...dto,
      siteTaxContexts: await this.siteTaxContextsOf(orgId, { purchaseItemIds: dto.itemIds }),
    });
  }

  // Takes released items back to allocating while nothing of them is past a draft PO
  unreleaseItems(id: string, dto: PurchaseItemIdsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.unrelease — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'po.purchases.items.unrelease', { id, ...dto });
  }

  // Releases allocations on their own for ordering, each joining its supplier's open draft PO at its item's site
  async releaseAllocations(id: string, dto: ReleasePurchaseAllocationsDto, orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.allocations.release — id: ${id}, ${dto.allocationIds.length} allocations`);
    return this.nats.send('commerce', 'po.purchases.allocations.release', {
      id,
      ...dto,
      siteTaxContexts: await this.siteTaxContextsOf(orgId, { allocationIds: dto.allocationIds }),
    });
  }

  // Takes released allocations back to allocating while nothing of them is past a draft PO
  unreleaseAllocations(id: string, dto: PurchaseAllocationIdsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.allocations.unrelease — id: ${id}, ${dto.allocationIds.length} allocations`);
    return this.nats.send('commerce', 'po.purchases.allocations.unrelease', { id, ...dto });
  }

  // Releases items across the purchasing organization's Open purchases from the item list, each purchase's as one release
  async releaseListedItems(dto: ReleaseListedPurchaseItemsDto, orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.itemList.release — ${dto.purchaseItemIds.length} items`);
    return this.nats.send('commerce', 'po.purchases.itemList.release', {
      ...dto,
      siteTaxContexts: await this.siteTaxContextsOf(orgId, { purchaseItemIds: dto.purchaseItemIds }),
    });
  }

  // Puts released allocations picked on the item list onto their suppliers' open draft POs
  async orderListedItems(dto: OrderPurchaseAllocationsDto, orgId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.itemList.order — ${dto.allocationIds.length} allocations`);
    return this.nats.send('commerce', 'po.purchases.itemList.order', {
      ...dto,
      siteTaxContexts: await this.siteTaxContextsOf(orgId, { allocationIds: dto.allocationIds }),
    });
  }

  // Sets the purchasing rules of one of the purchasing organization's sites
  updateSettings(siteId: string, dto: UpdatePurchaseSettingsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.settings.update — siteId: ${siteId}`);
    return this.nats.send('commerce', 'po.purchases.settings.update', { ...dto, siteId });
  }

  // Ties buying an item at one of the purchasing organization's sites to its sourcing rules there, or frees it
  setItemSourcingRulesRequired(
    inventoryItemId: string,
    siteId: string,
    dto: SetSourcingRulesRequiredDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.inventoryItems.sites.setSourcingRulesRequired — inventoryItemId: ${inventoryItemId}, siteId: ${siteId}`,
    );
    return this.nats.send('commerce', 'po.inventoryItems.sites.setSourcingRulesRequired', {
      inventoryItemId,
      siteId,
      ...dto,
    });
  }

  // Sets the purchasing group that buys an item for one of the purchasing organization's sites
  setItemPurchasingGroup(
    inventoryItemId: string,
    siteId: string,
    dto: PurchasingGroupChoiceDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.inventoryItems.sites.setPurchasingGroup — inventoryItemId: ${inventoryItemId}, siteId: ${siteId}`,
    );
    return this.nats.send('commerce', 'po.inventoryItems.sites.setPurchasingGroup', {
      inventoryItemId,
      siteId,
      purchasingGroupId: dto.purchasingGroupId,
    });
  }

  // Sets one purchasing group on an item at every site of the purchasing organization that carries it
  setItemPurchasingGroupOnAllSites(
    inventoryItemId: string,
    dto: PurchasingGroupChoiceDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.inventoryItems.sites.setPurchasingGroupOnAllSites — inventoryItemId: ${inventoryItemId}`);
    return this.nats.send('commerce', 'po.inventoryItems.sites.setPurchasingGroupOnAllSites', {
      inventoryItemId,
      purchasingGroupId: dto.purchasingGroupId,
    });
  }

  // Returns one purchase, the site that raised it named
  async findById(id: string, orgId: string): Promise<PurchaseResponseDto> {
    this.logger.log(`po.purchases.findById — id: ${id}`);
    const purchase = await this.nats.send<UnnamedPurchase>('commerce', 'po.purchases.findById', { id });
    const [named] = await this.ownerNames.withPurchasingOwners(orgId, [purchase]);
    return named;
  }

  // Returns one purchase item as its own page shows it, its site named
  async findItemById(id: string, itemId: string, orgId: string): Promise<PurchaseItemViewResponseDto> {
    this.logger.log(`po.purchases.items.findById — id: ${id}, itemId: ${itemId}`);
    const item = await this.nats.send<UnnamedItemView>('commerce', 'po.purchases.items.findById', { id, itemId });
    const [named] = await this.ownerNames.withSiteNames(orgId, [item]);
    return named;
  }

  // Returns the purchasing organization's purchases for the data table, each one a site raised naming that site
  async findForTable(userId: string, orgId: string): Promise<PurchaseTableResponseDto> {
    this.logger.log('po.purchases.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-po-purchases');
    const { result, count } = await this.nats.send<{ result: UnnamedPurchaseRow[]; count: number }>(
      'commerce',
      'po.purchases.table',
      state,
    );
    return {
      result: await this.ownerNames.withPurchasingOwners(orgId, result),
      count,
      state,
      activeViewId,
    };
  }

  // Returns one page of the item list with server-stored table state, each row's site named
  async findItemListTable(userId: string, orgId: string): Promise<PurchaseItemListTableResponseDto> {
    this.logger.log('po.purchases.itemList.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-po-purchase-items');
    const { result, count } = await this.nats.send<{ result: UnnamedItemListRow[]; count: number }>(
      'commerce',
      'po.purchases.itemList.table',
      state,
    );
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns one page of the items the purchasing organization's sites carry, each with how its site sources it and the
  // site named, with server-stored table state
  async findItemSourcingTable(userId: string, orgId: string): Promise<ItemSiteSourcingTableResponseDto> {
    this.logger.log('po.inventoryItems.sites.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-po-item-sourcing');
    const { result, count } = await this.nats.send<{ result: UnnamedSourcingRow[]; count: number }>(
      'commerce',
      'po.inventoryItems.sites.table',
      state,
    );
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns one page of a purchase's items with how far each has got and its site named, with server-stored table state
  async findItemsTable(id: string, userId: string, orgId: string): Promise<PurchaseItemTableResponseDto> {
    this.logger.log(`po.purchases.items.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-purchase-${id}-items`,
    );
    const { result, count } = await this.nats.send<{ result: UnnamedItemRow[]; count: number }>(
      'commerce',
      'po.purchases.items.table',
      { id, ...state },
    );
    return { result: await this.ownerNames.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Returns one page of the items a site carries that the purchase does not hold for it yet, with server-stored state
  async findItemCandidatesTable(id: string, userId: string): Promise<PurchaseItemCandidateTableResponseDto> {
    this.logger.log(`po.purchases.items.candidatesTable — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      'commerce-po-purchase-add-items',
    );
    const { result, count } = await this.nats.send<
      Omit<PurchaseItemCandidateTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'po.purchases.items.candidatesTable', { id, ...state });
    return { result, count, state, activeViewId };
  }

  // Returns one page of a purchase's items with the quotation lines quoting each, each item's site named
  async findItemComparisonTable(
    id: string,
    userId: string,
    orgId: string,
  ): Promise<PurchaseItemComparisonTableResponseDto> {
    this.logger.log(`po.purchases.items.findComparison — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-purchase-${id}-comparison`,
    );
    const { result, count } = await this.nats.send<{ result: UnnamedComparisonRow[]; count: number }>(
      'commerce',
      'po.purchases.items.findComparison',
      { id, ...state, siteTaxContexts: await this.siteTaxContextsOf(orgId, { purchaseId: id }) },
    );
    const items = await this.ownerNames.withSiteNames(
      orgId,
      result.map((row) => row.item),
    );
    const allocations = await Promise.all(
      result.map((row) => this.ownerNames.withSupplyingSites(orgId, row.allocations)),
    );
    return {
      result: result.map((row, index) => ({ ...row, item: items[index], allocations: allocations[index] })),
      count,
      state,
      activeViewId,
    };
  }

  // Returns one page of a purchase item's allocations, with server-stored table state
  async findItemAllocationsTable(
    id: string,
    itemId: string,
    userId: string,
    orgId: string,
  ): Promise<PurchaseItemAllocationTableResponseDto> {
    this.logger.log(`po.purchases.items.allocations.table — id: ${id}, itemId: ${itemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-purchase-${id}-item-${itemId}-allocations`,
    );
    const { result, count } = await this.nats.send<{ result: UnnamedAllocationRow[]; count: number }>(
      'commerce',
      'po.purchases.items.allocations.table',
      {
        id,
        itemId,
        ...state,
        siteTaxContexts: await this.siteTaxContextsOf(orgId, { purchaseItemIds: [itemId] }),
      },
    );
    return { result: await this.ownerNames.withSupplyingSites(orgId, result), count, state, activeViewId };
  }

  // Returns one page of the quotation lines quoting a purchase item, the cheapest marked, with server-stored table state
  async findItemQuotesTable(id: string, itemId: string, userId: string): Promise<PurchaseItemQuoteTableResponseDto> {
    this.logger.log(`po.purchases.quotations.itemTable — id: ${id}, itemId: ${itemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-purchase-${id}-item-${itemId}-quotes`,
    );
    const { result, count } = await this.nats.send<Omit<PurchaseItemQuoteTableResponseDto, 'state' | 'activeViewId'>>(
      'commerce',
      'po.purchases.quotations.itemTable',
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
    this.logger.log(`po.purchases.items.documents.table — id: ${id}, itemId: ${itemId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-purchase-${id}-item-${itemId}-documents`,
    );
    const { result, count } = await this.nats.send<
      Omit<PurchaseItemDocumentTableResponseDto, 'state' | 'activeViewId'>
    >('commerce', 'po.purchases.items.documents.table', { id, itemId, ...state });
    return { result, count, state, activeViewId };
  }

  // Returns one page of the quotations linked to a purchase, each owner named, with server-stored table state
  async findQuotationsTable(id: string, userId: string, orgId: string): Promise<PurchaseQuotationTableResponseDto> {
    this.logger.log(`po.purchases.quotations.table — id: ${id}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-po-purchase-${id}-quotations`,
    );
    const { result, count } = await this.nats.send<{
      result: Omit<PurchaseQuotationResponseDto, 'ownerName'>[];
      count: number;
    }>('commerce', 'po.purchases.quotations.table', { id, ...state });
    return { result: await this.ownerNames.resolve(orgId, result), count, state, activeViewId };
  }

  // Counts a purchase's item lines, the suppliers its items are allocated to and its requested quotations
  findCounts(id: string): Promise<PurchaseCountsResponseDto> {
    this.logger.log(`po.purchases.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.findCounts', { id });
  }

  // Returns how far a purchase's items have got and where it stands as a whole
  findProgress(id: string): Promise<PurchaseProgressSummaryResponseDto> {
    this.logger.log(`po.purchases.findProgress — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.findProgress', { id });
  }

  // Returns the actions a purchase offers and why the others are blocked
  findActions(id: string): Promise<PurchaseActionsResponseDto> {
    this.logger.log(`po.purchases.findActions — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.findActions', { id });
  }

  // Returns the newest activities of a purchase and who did each, before the point the user's saved context jumped to
  // (or now); the feed pushes a jump to the state and reloads this
  findActivities(
    id: string,
    query: ActivityPageQueryDto,
    orgId: string,
    userId: string,
  ): Promise<ActivityPageResponseDto> {
    return this.activities.findPage('po', orgId, userId, purchaseActivitySubject(id), query);
  }

  // Returns a purchase's activity calendar: its first and last activity, counted by the hour or the day
  findActivityCalendar(
    id: string,
    query: ActivityCalendarQueryDto,
    userId: string,
  ): Promise<ActivityCalendarResponseDto> {
    return this.activities.findCalendar('po', userId, purchaseActivitySubject(id), query);
  }

  // Counts a purchase's items in each bucket of the items table
  findItemFacets(id: string): Promise<PurchaseItemFacetsResponseDto> {
    this.logger.log(`po.purchases.items.findFacets — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.items.findFacets', { id });
  }

  // Counts what a purchase item's page lists
  findItemCounts(id: string, itemId: string): Promise<PurchaseItemCountsResponseDto> {
    this.logger.log(`po.purchases.items.findCounts — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'po.purchases.items.findCounts', { id, itemId });
  }

  // Returns how far a purchase item has got, in all and per supplier
  findItemProgress(id: string, itemId: string): Promise<PurchaseItemProgressResponseDto> {
    this.logger.log(`po.purchases.items.findProgress — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'po.purchases.items.findProgress', { id, itemId });
  }

  // Returns a purchase item's stock at its site, or null while the site does not carry it
  findItemSiteStock(id: string, itemId: string): Promise<PurchaseItemSiteStockResponseDto | null> {
    this.logger.log(`po.purchases.items.findSiteStock — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'po.purchases.items.findSiteStock', { id, itemId });
  }

  // Finds the step a supplier sells a purchase item in at the item's site, per unit
  findItemOrderMultiples(
    id: string,
    itemId: string,
    supplierId: string,
  ): Promise<PurchaseItemOrderMultipleResponseDto[]> {
    this.logger.log(`po.purchases.items.allocations.orderMultiples — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'po.purchases.items.allocations.orderMultiples', { id, itemId, supplierId });
  }

  // Previews releasing items: the draft POs it joins or opens, the rates it needs and what keeps each item back
  async findReleasePreview(
    id: string,
    dto: PurchaseItemIdsDto,
    orgId: string,
  ): Promise<PurchaseReleasePreviewResponseDto> {
    this.logger.log(`po.purchases.items.releasePreview — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'po.purchases.items.releasePreview', {
      id,
      ...dto,
      siteTaxContexts: await this.siteTaxContextsOf(orgId, { purchaseItemIds: dto.itemIds }),
    });
  }

  // Previews releasing allocations: the draft POs it joins or opens, the rates it needs and what keeps each allocation back
  async findAllocationReleasePreview(
    id: string,
    dto: PurchaseAllocationIdsDto,
    orgId: string,
  ): Promise<PurchaseReleasePreviewResponseDto> {
    this.logger.log(`po.purchases.allocations.releasePreview — id: ${id}, ${dto.allocationIds.length} allocations`);
    return this.nats.send('commerce', 'po.purchases.allocations.releasePreview', {
      id,
      ...dto,
      siteTaxContexts: await this.siteTaxContextsOf(orgId, { allocationIds: dto.allocationIds }),
    });
  }

  // Returns one row per supplier a purchase's items are allocated to, with how far its allocations got and its POs
  findSuppliers(id: string): Promise<PurchaseSupplierSummaryResponseDto[]> {
    this.logger.log(`po.purchases.suppliers — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.suppliers', { id });
  }

  // Returns the documents of each supplier on a purchase
  findDocuments(id: string): Promise<PurchaseSupplierDocumentsResponseDto[]> {
    this.logger.log(`po.purchases.suppliers.findDocuments — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.suppliers.findDocuments', { id });
  }

  // Returns the purchasing rules of each of the purchasing organization's sites, each site named
  async findSettings(orgId: string): Promise<PurchaseSettingsRowResponseDto[]> {
    this.logger.log('po.purchases.settings.findForSites');
    const settings = await this.nats.send<PurchaseSettingsResponseDto[]>(
      'commerce',
      'po.purchases.settings.findForSites',
      {},
    );
    return this.ownerNames.withSiteNames(orgId, settings);
  }

  // Deletes an open purchase none of whose items is released
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.delete — id: ${id}`);
    return this.nats.send('commerce', 'po.purchases.delete', { id });
  }

  // Removes an item
  deleteItem(id: string, itemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.delete — id: ${id}, itemId: ${itemId}`);
    return this.nats.send('commerce', 'po.purchases.items.delete', { id, itemId });
  }

  // Removes many items from a purchase at once
  bulkDeleteItems(id: string, dto: BulkDeletePurchaseItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.bulkDelete — id: ${id}, ${dto.itemIds.length} items`);
    return this.nats.send('commerce', 'po.purchases.items.bulkDelete', { id, ...dto });
  }

  // Removes an allocation of an unreleased item
  deleteAllocation(id: string, allocationId: string): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.allocations.delete — id: ${id}, allocationId: ${allocationId}`);
    return this.nats.send('commerce', 'po.purchases.items.allocations.delete', { id, allocationId });
  }

  // What the sites the items or allocations are for, and our own sites that may supply them, buy and sell under, which
  // commerce-service checks and prices what our own sites supply by; none while no site of ours is a supplier
  private async siteTaxContextsOf(
    orgId: string,
    of: { purchaseId: string } | { purchaseItemIds: string[] } | { allocationIds: string[] },
  ): Promise<SiteTaxContext[]> {
    const { receivingSiteIds, supplyingSiteIds } = await this.nats.send<{
      receivingSiteIds: string[];
      supplyingSiteIds: string[];
    }>('commerce', 'po.purchases.items.findSupplySites', of);
    if (supplyingSiteIds.length === 0) return [];
    return [...(await this.siteTaxContexts.require(orgId, [...receivingSiteIds, ...supplyingSiteIds])).values()];
  }
}
