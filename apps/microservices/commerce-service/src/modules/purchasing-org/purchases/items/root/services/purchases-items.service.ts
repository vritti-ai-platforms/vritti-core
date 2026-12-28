import { ActivitiesDomainService } from '@domain/activities/services/activities.service';
import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import { InventoryItemSitesDomainService } from '@domain/inventory-item-sites/services/inventory-item-sites.service';
import { InventoryItemDto } from '@domain/inventory-items/dto/entity/inventory-item.dto';
import type { PurchaseCandidateRow } from '@domain/inventory-items/repositories/inventory-items.repository';
import { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type { PurchaseItemFacets } from '@domain/purchase-items/dto/entity/purchase-item-table-row.dto';
import type { BulkCreatePurchaseItemsDto } from '@domain/purchase-items/dto/request/bulk-create-purchase-items.dto';
import type { BulkDeletePurchaseItemsDto } from '@domain/purchase-items/dto/request/bulk-delete-purchase-items.dto';
import type { BulkSetPurchaseItemsDefaultOrderDateDto } from '@domain/purchase-items/dto/request/bulk-set-purchase-items-default-order-date.dto';
import type { BulkSetPurchaseItemsNeededByDto } from '@domain/purchase-items/dto/request/bulk-set-purchase-items-needed-by.dto';
import type { CreatePurchaseItemDto } from '@domain/purchase-items/dto/request/create-purchase-item.dto';
import type { UpdatePurchaseItemDto } from '@domain/purchase-items/dto/request/update-purchase-item.dto';
import {
  type PurchaseItemProgressRow,
  type PurchaseItemRow,
  PurchaseItemsDomainRepository,
  type QuotingScope,
} from '@domain/purchase-items/repositories/purchase-items.repository';
import {
  type PurchaseItemLine,
  PurchaseItemsDomainService,
} from '@domain/purchase-items/services/purchase-items.service';
import type { PurchaseRow } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { PurchasingGroupsDomainService } from '@domain/purchasing-groups/services/purchasing-groups.service';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import type { UnitRatioDto } from '@domain/uom-conversions/dto/entity/unit-ratio.dto';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import { conditionValue } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { CurrencyAmountDto, type CurrencyCode } from '@vritti/api-sdk/money';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseActivityActionValues, purchaseActivitySubject } from '@vritti/commerce-activities';
import { type ActivityQuantityRef, type ActivityRef, changesBetween } from '@vritti/platform/activity';
import type { NatsHeaders, NatsSiteContext } from '@vritti/platform/tenancy';
import { decimalsMessage, fitsDecimals, SiteItemStatusValues } from '@/db/schema';
import { toSiteStockDisplay, upToMaxOf } from '@/modules/site/inventory-items/root/dto/entity/site-stock-display.dto';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchasesQuotationsService } from '../../../quotations/services/purchases-quotations.service';
import {
  PurchasesAllocationsService,
  type SupplyPriceScope,
} from '../../allocations/services/purchases-allocations.service';
import type { PurchaseItemCandidateRowDto } from '../dto/entity/purchase-item-candidate-row.dto';
import type { PurchaseItemComparisonDto } from '../dto/entity/purchase-item-detail.dto';
import { PurchaseItemQuoteDto } from '../dto/entity/purchase-item-quote.dto';
import {
  type PurchaseItemProgressInDisplayUnit,
  PurchaseItemRowDto,
  PurchaseItemSupplierProgressDto,
} from '../dto/entity/purchase-item-row.dto';
import type { PurchaseItemSiteStockDto } from '../dto/entity/purchase-item-site-stock.dto';
import {
  PurchaseItemCountsDto,
  PurchaseItemDocumentDto,
  PurchaseItemProgressDto,
  PurchaseItemViewDto,
} from '../dto/entity/purchase-item-view.dto';
import { PurchaseSourcingAllocationDto } from '../dto/entity/purchase-sourcing-allocation.dto';
import type { PurchaseSupplySitesDto } from '../dto/entity/purchase-supply-sites.dto';
import type { PurchaseSupplySitesQueryDto } from '../dto/request/purchase-supply-sites-query.dto';

@Injectable()
export class PurchasesItemsService {
  private readonly logger = new Logger(PurchasesItemsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly itemsService: PurchaseItemsDomainService,
    private readonly purchaseItemsRepository: PurchaseItemsDomainRepository,
    private readonly allocationsService: PurchaseItemAllocationsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly inventoryItemSitesService: InventoryItemSitesDomainService,
    private readonly purchaseQuotationsService: PurchasesQuotationsService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly inventoryItemsService: InventoryItemsDomainService,
    private readonly orderingService: PurchaseOrderingService,
    private readonly purchasesAllocationsService: PurchasesAllocationsService,
    private readonly purchasingGroupsService: PurchasingGroupsDomainService,
    private readonly activitiesService: ActivitiesDomainService,
    private readonly suppliersService: SuppliersDomainService,
  ) {}

  // Adds an item enabled at one of the purchasing organization's sites to the purchase's items for that site, refusing
  // one the purchase already has for it or a default order date after today at the site; its purchasing group, the one
  // given else the site item's, must be the caller's
  async create(
    dto: CreatePurchaseItemDto,
    sites: NatsSiteContext[],
    headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string }>> {
    const site = this.purchasesRepository.requireSiteOf(sites, dto.siteId);
    this.orderingService.assertOrderDateNotAhead(dto.defaultOrderDate, site.timezone || undefined, 'defaultOrderDate');
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    if (dto.defaultOrderDate) this.purchasesRepository.assertApproved(purchase, 'Cannot Set Order Date');
    const purchasingGroupId = await this.purchasingGroupForItem(dto.siteId, dto.inventoryItemId, dto.purchasingGroupId);
    this.purchasesRepository.assertPurchasingGroupAllowed(purchasingGroupId, headers.purchasingGroupIds);
    const item = await this.database.runInTransaction(async () => {
      const added = await this.itemsService.add(purchase, dto, purchasingGroupId);
      await this.recordItemsAdded(purchase.id, [added.id]);
      return added;
    });
    this.logger.log(`purchases.items.create — ${purchase.purchaseNumber}, item: ${dto.inventoryItemId}`);
    return {
      success: true,
      message: `Item added to "${purchase.purchaseNumber}".`,
      data: { id: item.id },
    };
  }

  // Adds the picked items to an open purchase for one of the purchasing organization's sites in one go, each a new line
  // with the quantity sent for it and its purchasing group as create resolves it. Refused whole, naming every item that
  // cannot be added and why, so the page can flag them
  async bulkCreate(
    dto: BulkCreatePurchaseItemsDto,
    sites: NatsSiteContext[],
    headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ added: number }>> {
    const site = this.purchasesRepository.requireSiteOf(sites, dto.siteId);
    this.purchasesRepository.assertPurchasingGroupAllowed(dto.purchasingGroupId, headers.purchasingGroupIds);
    this.orderingService.assertOrderDateNotAhead(dto.defaultOrderDate, site.timezone || undefined, 'defaultOrderDate');
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    if (dto.defaultOrderDate) this.purchasesRepository.assertApproved(purchase, 'Cannot Set Order Date');
    const lines = await this.linesForSite(purchase, dto.siteId, dto.items, {
      purchasingGroupId: dto.purchasingGroupId,
      callerGroupIds: headers.purchasingGroupIds,
    });
    const items = await this.database.runInTransaction(async () => {
      const added = await this.itemsService.addMany(purchase, dto.siteId, lines, {
        neededBy: dto.neededBy ?? null,
        defaultOrderDate: dto.defaultOrderDate ?? null,
      });
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.ITEMS_ADDED,
        params: { items: PurchasesItemsService.quantityRefsOf(lines) },
      });
      return added;
    });
    this.logger.log(`purchases.items.bulkCreate — ${purchase.purchaseNumber}, ${items.length} items`);
    return {
      success: true,
      message: `${pluralize('item', items.length, true)} added to "${purchase.purchaseNumber}".`,
      data: { added: items.length },
    };
  }

  // Changes a purchase item's quantity, purchasing group (one of the caller's), needed-by date, default order date (not
  // after today at its site) or note; a new default order date moves the item's unreleased allocations that kept the old
  // one along with it, re-pricing those priced from the supplier's list, in one transaction
  async update(
    dto: UpdatePurchaseItemDto,
    sites: NatsSiteContext[],
    headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.purchasesRepository.assertPurchasingGroupAllowed(dto.purchasingGroupId, headers.purchasingGroupIds);
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, dto.itemId);
    this.itemsService.assertCallersGroup([item]);
    const site = this.purchasesRepository.requireSiteOf(sites, item.siteId, 'itemId');
    this.orderingService.assertOrderDateNotAhead(dto.defaultOrderDate, site.timezone || undefined, 'defaultOrderDate');
    const group =
      dto.purchasingGroupId === undefined || dto.purchasingGroupId === item.purchasingGroupId
        ? undefined
        : await this.purchasingGroupsService.findById(dto.purchasingGroupId);
    if (dto.defaultOrderDate === undefined || dto.defaultOrderDate === item.defaultOrderDate) {
      await this.database.runInTransaction(async () => {
        await this.itemsService.update(purchase, item, dto);
        await this.recordItemChange(purchase.id, item, dto, group);
      });
      return { success: true, message: `"${item.inventoryItemName}" updated on "${purchase.purchaseNumber}".` };
    }

    this.purchasesRepository.assertApproved(purchase, 'Cannot Set Order Date');
    const defaultOrderDate = dto.defaultOrderDate;
    const moved = await this.database.runInTransaction(async () => {
      const [locked] = await this.purchaseItemsRepository.lockOnPurchase(purchase.id, [item.id]);
      await this.itemsService.update(purchase, item, dto);
      await this.recordItemChange(purchase.id, item, dto, group);
      return this.purchasesAllocationsService.followDefaultOrderDate(
        purchase,
        [{ item: locked, defaultOrderDate }],
        sites,
      );
    });
    this.logger.log(
      `purchases.items.update — ${purchase.purchaseNumber}, item: ${item.id}, ${moved} allocations moved`,
    );
    return {
      success: true,
      message:
        moved === 0
          ? `"${item.inventoryItemName}" updated on "${purchase.purchaseNumber}".`
          : `"${item.inventoryItemName}" updated on "${purchase.purchaseNumber}"; ${pluralize('allocation', moved, true)} moved to the new order date.`,
    };
  }

  // Sets or clears the default order date (not after today at their sites) of up to 100 of an open purchase's items
  // the caller buys for; each item's unreleased allocations that kept its old default move with it, those priced from the
  // supplier's list re-priced on their new order day, in one transaction
  async bulkSetDefaultOrderDate(
    dto: BulkSetPurchaseItemsDefaultOrderDateDto,
    sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesRepository.assertApproved(purchase, 'Cannot Set Order Date');
    const ids = _.uniq(dto.purchaseItemIds);
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(purchase.id, ids);
    this.itemsService.assertCallersGroup(items);
    for (const item of items) {
      const site = this.purchasesRepository.requireSiteOf(sites, item.siteId, 'purchaseItemIds');
      this.orderingService.assertOrderDateNotAhead(
        dto.defaultOrderDate,
        site.timezone || undefined,
        'defaultOrderDate',
      );
    }

    const moved = await this.database.runInTransaction(async () => {
      const locked = await this.purchaseItemsRepository.lockOnPurchase(purchase.id, ids);
      await this.itemsService.setDefaultOrderDate(purchase, ids, dto.defaultOrderDate);
      const movedAllocations = await this.purchasesAllocationsService.followDefaultOrderDate(
        purchase,
        locked.map((item) => ({ item, defaultOrderDate: dto.defaultOrderDate })),
        sites,
      );
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.ITEMS_ORDER_DATE_SET,
        params: {
          items: PurchasesItemsService.refsOf(items),
          defaultOrderDate: dto.defaultOrderDate,
          movedAllocations,
        },
      });
      return movedAllocations;
    });
    this.logger.log(
      `purchases.items.bulkSetDefaultOrderDate — ${purchase.purchaseNumber}, ${ids.length} items, ${moved} allocations moved`,
    );
    const what = dto.defaultOrderDate === null ? 'cleared' : 'set';
    return {
      success: true,
      message:
        moved === 0
          ? `Default order date ${what} on ${pluralize('item', ids.length, true)}.`
          : `Default order date ${what} on ${pluralize('item', ids.length, true)}; ${pluralize('allocation', moved, true)} moved with it.`,
    };
  }

  // Sets or clears the needed-by date of many of a purchase's items at once, all of them in the purchasing groups the caller
  // buys for
  async bulkSetNeededBy(dto: BulkSetPurchaseItemsNeededByDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const ids = _.uniq(dto.purchaseItemIds);
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(purchase.id, ids);
    this.itemsService.assertCallersGroup(items);
    await this.setNeededBy(purchase, items, dto.neededBy);
    this.logger.log(`purchases.items.bulkSetNeededBy — ${purchase.purchaseNumber}, ${ids.length} items`);
    return {
      success: true,
      message: `Needed-by date ${dto.neededBy === null ? 'cleared' : 'set'} on ${pluralize('item', ids.length, true)}.`,
    };
  }

  // Returns one purchase item as its own page shows it: the item with its category and tax class and what stops it being
  // bought at its site
  async findById(id: string, itemId: string, sites: NatsSiteContext[]): Promise<PurchaseItemViewDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const item = await this.purchaseItemsRepository.findViewOnPurchaseOrThrow(purchase.id, itemId);
    const [schedule] = await this.purchasesAllocationsService.findItemOrderBys(
      purchase,
      [{ ...item, released: item.releasedAt !== null }],
      sites,
    );
    return PurchaseItemViewDto.fromView(
      item,
      schedule,
      this.uomConversionsService.toDisplayUomQuantities(
        {
          primaryQty: item.primaryQty,
          allocatedPrimaryQty: new Decimal(item.allocatedPrimaryQty).toNumber(),
          releasedPrimaryQty: item.releasedPrimaryQty,
        },
        item.displayUnitRatios,
      ),
    );
  }

  // Returns one page of a purchase's items with how far each has got, filtered by the bucket the table is on
  async findForTable(
    id: string,
    state: TableState,
    sites: NatsSiteContext[],
  ): Promise<{ result: PurchaseItemRowDto[]; count: number }> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const { result, count } = await this.itemsService.findForTable(purchase, this.quotingScopeOf(), state);
    const schedules = await this.purchasesAllocationsService.findItemOrderBys(
      purchase,
      result.map((row) => ({ ...row, released: row.releasedAt !== null })),
      sites,
    );
    return {
      result: result.map((row, index) =>
        PurchaseItemRowDto.fromRow(row, schedules[index], this.progressInDisplayUnit(row)),
      ),
      count,
    };
  }

  // Returns one page of a purchase's candidates at the purchasing organization's site picked in the table context; none
  // until a site is picked
  async findCandidatesForTable(
    id: string,
    state: TableState,
    sites: NatsSiteContext[],
    headers: NatsHeaders,
  ): Promise<{ result: PurchaseItemCandidateRowDto[]; count: number }> {
    const siteId = conditionValue(state.filters.context, 'site');
    if (!siteId) return { result: [], count: 0 };
    const site = this.purchasesRepository.requireSiteOf(sites, siteId);
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    return this.findCandidatesAtSite(
      purchase,
      site,
      this.purchasesRepository.callerPurchasingGroupIds(headers.purchasingGroupIds),
      {
        ...state,
        filters: { ...state.filters, context: state.filters.context.filter((condition) => condition.field !== 'site') },
      },
    );
  }

  // Returns one page of a purchase's candidates at a site — the items the site carries that the purchase does not hold
  // for it yet, the given purchasing groups' items first — each with its stock there valued in the site's legal entity's
  // currency, what is on order, the suggested quantity up to its maximum and the units it can be entered in
  async findCandidatesAtSite(
    purchase: PurchaseRow,
    site: NatsSiteContext,
    purchasingGroupIds: string[] | null,
    state: TableState,
  ): Promise<{ result: PurchaseItemCandidateRowDto[]; count: number }> {
    const page = await this.inventoryItemsService.findPurchaseCandidatesForTable(
      { siteId: site.siteId, purchaseId: purchase.id, purchasingGroupIds },
      state,
    );
    const units = await this.unitsOf(page.result);
    return {
      result: page.result.map((row) =>
        this.toCandidateRow(row, units.get(row.id) ?? [], site.currencyCode as CurrencyCode),
      ),
      count: page.count,
    };
  }

  // Returns one page of the document lines that move a purchase item: its PO lines and the deliveries, receipts and
  // invoices on them
  async findDocumentsTable(
    id: string,
    itemId: string,
    state: TableState,
  ): Promise<{ result: PurchaseItemDocumentDto[]; count: number }> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const ratios = await this.purchaseItemsRepository.findDisplayUnitRatiosOrThrow(purchase.id, itemId);
    const { result, count } = await this.itemsService.findDocumentsForTable(itemId, state);
    return {
      result: result.map((row) =>
        PurchaseItemDocumentDto.from(
          row,
          this.uomConversionsService.toDisplayUomQuantities({ primaryQty: row.primaryQty }, ratios),
        ),
      ),
      count,
    };
  }

  // Counts a purchase's items in each bucket of the items table
  async findFacets(id: string): Promise<PurchaseItemFacets> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    return this.itemsService.findFacets(purchase, this.quotingScopeOf());
  }

  // Returns one page of a purchase's items, each with the quotation lines that quote it, cheapest per primary unit
  // first, and its allocations
  async findComparison(
    id: string,
    state: TableState,
    sites: NatsSiteContext[],
    supply: SupplyPriceScope,
  ): Promise<{ result: PurchaseItemComparisonDto[]; count: number }> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const page = await this.itemsService.findForTable(purchase, this.quotingScopeOf(), state);
    const itemIds = page.result.map((item) => item.id);
    const [allocations, quotations, schedules] = await Promise.all([
      this.describeAllocations(purchase, page.result, sites, supply),
      this.purchaseQuotationsService.findForItems(purchase, itemIds),
      this.purchasesAllocationsService.findItemOrderBys(
        purchase,
        page.result.map((item) => ({ ...item, released: item.releasedAt !== null })),
        sites,
      ),
    ]);
    return {
      result: page.result.map((item, index) => ({
        item: PurchaseItemRowDto.fromRow(item, schedules[index], this.progressInDisplayUnit(item)),
        quotes: PurchaseItemQuoteDto.forItem(quotations, item.id),
        allocations: allocations.filter((allocation) => allocation.purchaseItemId === item.id),
      })),
      count: page.count,
    };
  }

  // Counts what a purchase item's page lists: its allocations, quotes and document lines
  async findCounts(id: string, itemId: string): Promise<PurchaseItemCountsDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    return PurchaseItemCountsDto.from(await this.purchaseItemsRepository.findCountsOrThrow(purchase.id, itemId));
  }

  // Returns how far a purchase item has got in primary units, in all and per supplier
  async findProgress(id: string, itemId: string): Promise<PurchaseItemProgressDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const progress = await this.purchaseItemsRepository.findProgressOrThrow(purchase.id, itemId);
    return PurchaseItemProgressDto.from(progress, this.progressInDisplayUnit(progress));
  }

  // Returns how the purchase item's site carries the item and the stock it holds there, valued in the site's legal
  // entity's currency, with what this purchase still has requested of it set apart from what other purchases do; null
  // while the site does not carry it
  async findSiteStock(id: string, itemId: string, sites: NatsSiteContext[]): Promise<PurchaseItemSiteStockDto | null> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, itemId);
    const site = this.purchasesRepository.requireSiteOf(sites, item.siteId, 'itemId');
    const [stock, thisPurchasePrimaryQty] = await Promise.all([
      this.inventoryItemSitesService.findStockAtSite(
        item.inventoryItemId,
        item.siteId,
        site.currencyCode as CurrencyCode,
      ),
      this.purchaseItemsRepository.findStillRequestedPrimaryQty(purchase.id, itemId),
    ]);
    if (!stock) return null;
    const { displayUnitRatios, ...rest } = stock;
    const elsewhere = {
      ...rest,
      requestedPrimaryQty: Decimal.max(
        new Decimal(stock.requestedPrimaryQty).minus(thisPurchasePrimaryQty),
        0,
      ).toNumber(),
    };
    return {
      ...elsewhere,
      thisPurchasePrimaryQty,
      display: toSiteStockDisplay(elsewhere, (qty) =>
        this.uomConversionsService.toDisplayUomQuantity(qty, displayUnitRatios),
      ),
    };
  }

  // The purchasing group an item goes to at a site, refusing an item the site does not carry or has blocked buying: the
  // one given, else the item's at the site
  async purchasingGroupForItem(siteId: string, inventoryItemId: string, given: string | undefined): Promise<string> {
    await this.inventoryItemSitesRepository.canPurchaseAtSite([inventoryItemId], 'inventoryItemId', siteId);
    const groups = await this.siteItemGroupsOf(siteId, [inventoryItemId], given);
    return this.groupAtSite(groups, inventoryItemId);
  }

  // Checks picked items before they are added to a purchase for a site in one go, each with the quantity sent and its
  // purchasing group as create resolves it, among the caller's when they are limited to some. Refused whole, naming
  // every item that cannot be added and why, so the page can flag them
  async linesForSite(
    purchase: PurchaseRow,
    siteId: string,
    picked: { inventoryItemId: string; primaryQty: number }[],
    groups: { purchasingGroupId: string | undefined; callerGroupIds: string | undefined },
  ): Promise<PurchaseItemLine[]> {
    const ids = picked.map((item) => item.inventoryItemId);
    if (new Set(ids).size !== ids.length) throw new BadRequestException('Each item can be sent only once.');
    const facts = new Map(
      (await this.inventoryItemSitesRepository.findPurchasingAtSite(ids, siteId)).map((row) => [
        row.inventoryItemId,
        row,
      ]),
    );
    const held = new Set(await this.purchaseItemsRepository.findOnPurchaseItemIds(purchase.id, siteId, ids));
    const groupOf = await this.siteItemGroupsOf(siteId, ids, groups.purchasingGroupId);

    const errors: { field: string; message: string }[] = [];
    const lines = picked.flatMap(({ inventoryItemId, primaryQty }) => {
      const field = `items.${inventoryItemId}`;
      const row = facts.get(inventoryItemId);
      if (held.has(inventoryItemId)) {
        errors.push({ field, message: 'Already on this purchase for this site' });
        return [];
      }
      if (!row || row.siteItemStatus === null) {
        errors.push({ field, message: 'Not carried at this site' });
        return [];
      }
      if (row.siteItemStatus !== SiteItemStatusValues.ACTIVE) {
        errors.push({ field, message: 'Purchasing blocked' });
        return [];
      }
      if (!fitsDecimals(primaryQty, row.uomDecimals)) {
        errors.push({ field, message: decimalsMessage(row.uomSymbol, row.uomDecimals) });
        return [];
      }
      const purchasingGroupId = this.groupAtSite(groupOf, inventoryItemId);
      if (!this.purchasesRepository.isPurchasingGroupAllowed(purchasingGroupId, groups.callerGroupIds)) {
        errors.push({ field, message: 'Bought by another desk' });
        return [];
      }
      return [
        {
          inventoryItemId,
          inventoryItemName: row.name,
          primaryUomSymbol: row.uomSymbol,
          primaryQty,
          purchasingGroupId,
        },
      ];
    });
    if (errors.length > 0) {
      throw new ConflictException({
        label: 'Items Need Attention',
        detail: `${pluralize('selected item', errors.length, true)} cannot be added; fix or untick them and add again.`,
        errors,
      });
    }
    return lines;
  }

  // Logs the given new lines of a purchase as added, each by its item's name with its quantity, in the caller's
  // transaction
  async recordItemsAdded(purchaseId: string, purchaseItemIds: string[]): Promise<void> {
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(purchaseId, purchaseItemIds);
    await this.activitiesService.record(purchaseActivitySubject(purchaseId), {
      action: PurchaseActivityActionValues.ITEMS_ADDED,
      params: { items: PurchasesItemsService.quantityRefsOf(items) },
    });
  }

  // Logs what an edit changed on a purchase item: its quantity, purchasing group, dates and note; nothing when nothing
  // did. The new purchasing group comes loaded when it changes
  async recordItemChange(
    purchaseId: string,
    item: PurchaseItemRow,
    fields: Pick<UpdatePurchaseItemDto, 'primaryQty' | 'neededBy' | 'defaultOrderDate' | 'notes'>,
    group: ActivityRef | undefined,
  ): Promise<void> {
    const changes = changesBetween(
      {
        quantity: item.primaryQty,
        purchasingGroup: { id: item.purchasingGroupId, name: item.purchasingGroupName },
        neededBy: item.neededBy,
        defaultOrderDate: item.defaultOrderDate,
        notes: item.notes,
      },
      {
        quantity: fields.primaryQty,
        purchasingGroup: group && { id: group.id, name: group.name },
        neededBy: fields.neededBy,
        defaultOrderDate: fields.defaultOrderDate,
        notes: fields.notes,
      },
    );
    if (changes.length === 0) return;
    await this.activitiesService.record(purchaseActivitySubject(purchaseId), {
      action: PurchaseActivityActionValues.ITEM_CHANGED,
      params: { item: { id: item.inventoryItemId, name: item.inventoryItemName }, unit: item.primaryUomSymbol },
      changes,
    });
  }

  // Sets or clears the needed-by date of the given items of a purchase and logs it, in one transaction
  async setNeededBy(purchase: PurchaseRow, items: PurchaseItemRow[], neededBy: string | null): Promise<void> {
    await this.database.runInTransaction(async () => {
      await this.itemsService.setNeededBy(
        purchase,
        items.map((item) => item.id),
        neededBy,
      );
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.ITEMS_NEEDED_BY_SET,
        params: { items: PurchasesItemsService.refsOf(items), neededBy },
      });
    });
  }

  // Returns the sites the purchase's items, or the items or allocations named, are for and our own sites that are
  // suppliers, whose tax and sales details the request that allocates or releases them has to bring
  async findSupplySites(query: PurchaseSupplySitesQueryDto): Promise<PurchaseSupplySitesDto> {
    const [receivingSiteIds, supplyingSiteIds] = await Promise.all([
      this.purchaseItemsRepository.findSiteIds(query),
      this.suppliersService.findSupplyingSiteIds(),
    ]);
    return { receivingSiteIds, supplyingSiteIds };
  }

  // Removes an item from a purchase's items
  async delete(id: string, itemId: string): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, itemId);
    this.itemsService.assertCallersGroup([item]);
    await this.removeItems(purchase, [item]);
    return { success: true, message: `"${item.inventoryItemName}" removed from "${purchase.purchaseNumber}".` };
  }

  // Removes the selected items from an open purchase in one go; refused whole when any is not on it or is allocated
  async bulkDelete(dto: BulkDeletePurchaseItemsDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(purchase.id, dto.itemIds);
    this.itemsService.assertCallersGroup(items);
    await this.removeItems(purchase, items);
    return {
      success: true,
      message: `${pluralize('item', items.length, true)} removed from "${purchase.purchaseNumber}".`,
    };
  }

  // Removes the given items from a purchase and logs it, in one transaction
  async removeItems(purchase: PurchaseRow, items: PurchaseItemRow[]): Promise<void> {
    await this.database.runInTransaction(async () => {
      await this.itemsService.removeMany(purchase, items);
      await this.activitiesService.record(purchaseActivitySubject(purchase.id), {
        action: PurchaseActivityActionValues.ITEMS_REMOVED,
        params: { items: PurchasesItemsService.quantityRefsOf(items) },
      });
    });
  }

  // Names purchase items for an activity by their inventory items, each with its quantity in its stock unit then
  static quantityRefsOf(
    items: Pick<PurchaseItemRow, 'inventoryItemId' | 'inventoryItemName' | 'primaryQty' | 'primaryUomSymbol'>[],
  ): ActivityQuantityRef[] {
    return items.map((item) => ({
      id: item.inventoryItemId,
      name: item.inventoryItemName,
      quantity: item.primaryQty,
      unit: item.primaryUomSymbol,
    }));
  }

  // Names purchase items for an activity by their inventory items
  private static refsOf(items: Pick<PurchaseItemRow, 'inventoryItemId' | 'inventoryItemName'>[]): ActivityRef[] {
    return items.map((item) => ({ id: item.inventoryItemId, name: item.inventoryItemName }));
  }

  // Shapes a candidate the way the site stock table shows an item, with what is on order, up to its maximum and its units
  private toCandidateRow(
    row: PurchaseCandidateRow,
    units: UnitRatioDto[],
    leCurrencyCode: CurrencyCode,
  ): PurchaseItemCandidateRowDto {
    const toDisplay = (qty: number) => this.uomConversionsService.toDisplayUomQuantity(qty, row.displayUnitRatios);
    return {
      ...InventoryItemDto.from(row),
      atSite: true,
      siteItemStatus: row.siteItemStatus,
      blockedReason: row.blockedReason,
      replenishment: row.replenishment,
      reorderPoint: row.reorderPoint,
      safetyStock: row.safetyStock,
      maxStock: row.maxStock,
      onHand: row.onHand,
      stockValue: CurrencyAmountDto.from(row.stockValue, leCurrencyCode),
      stockStatus: row.stockStatus,
      locations: row.locations,
      inTransit: row.inTransit,
      onPoPrimaryQty: row.onPoPrimaryQty,
      requestedPrimaryQty: row.requestedPrimaryQty,
      committedPrimaryQty: row.committedPrimaryQty,
      purchasingGroupId: row.purchasingGroupId,
      purchasingGroupName: row.purchasingGroupName,
      purchasingGroupCode: row.purchasingGroupCode,
      display: toSiteStockDisplay(row, toDisplay),
      upToMaxPrimaryQty: upToMaxOf(row),
      fillPrimaryQty: this.fillOf(row, units),
      units,
    };
  }

  // What "Fill to max" adds: up to the maximum in whole display units, never past it, at least one display unit — to
  // the decimals the item's unit takes; null when nothing is needed or there are no levels
  private fillOf(row: PurchaseCandidateRow, units: UnitRatioDto[]): number | null {
    const upToMax = upToMaxOf(row);
    if (upToMax === null || upToMax <= 0) return null;
    const display = units.find((unit) => unit.uomId === row.displayUomId);
    const perDisplayUnit = display ? new Decimal(display.primaryUomQty).div(display.uomQty) : new Decimal(1);
    const fill = Decimal.max(new Decimal(upToMax).div(perDisplayUnit).floor(), 1).times(perDisplayUnit);
    const fitted = fill.toDecimalPlaces(row.uomDecimals, Decimal.ROUND_DOWN);
    return Decimal.max(fitted, Decimal.pow(10, -row.uomDecimals)).toNumber();
  }

  // The units each candidate's quantity can be entered in, with their ratios to its primary unit, keyed by item
  private async unitsOf(rows: PurchaseCandidateRow[]): Promise<Map<string, UnitRatioDto[]>> {
    const allowed = await this.inventoryItemsService.findAllowedUomIdsForItems(rows.map((row) => row.id));
    return this.uomConversionsService.findUnitRatiosForItems(
      rows.map((row) => ({
        inventoryItemId: row.id,
        primaryUomId: row.uomId,
        uomIds: allowed.get(row.id) ?? [row.uomId],
      })),
    );
  }

  // When the purchase's quotations count: valid on each item's order day, today standing in for an item without a
  // default order date or needed-by date
  private quotingScopeOf(): QuotingScope {
    return { today: this.orderingService.todayAt() };
  }

  // The purchasing group the item goes to, refusing an item the site does not carry
  private groupAtSite(groups: Map<string, string>, inventoryItemId: string): string {
    const purchasingGroupId = groups.get(inventoryItemId);
    if (purchasingGroupId) return purchasingGroupId;
    throw new ConflictException({
      label: 'Not Carried at Site',
      detail: 'The site does not carry this item, so no purchasing group buys it there. Add it to the site first.',
      errors: [{ field: 'inventoryItemId', message: 'Not carried at this site' }],
    });
  }

  // The purchasing group each item goes to: the one given, else the item's at the site
  private async siteItemGroupsOf(
    siteId: string,
    inventoryItemIds: string[],
    given: string | undefined,
  ): Promise<Map<string, string>> {
    if (given) return new Map(inventoryItemIds.map((inventoryItemId) => [inventoryItemId, given]));
    const rows = await this.purchaseItemsRepository.findSiteItemGroups(siteId, inventoryItemIds);
    return new Map(rows.map((row) => [row.inventoryItemId, row.purchasingGroupId]));
  }

  // Expresses how far a purchase item has got, in all and per supplier, in the item's display unit
  private progressInDisplayUnit(row: PurchaseItemProgressRow): PurchaseItemProgressInDisplayUnit {
    const ratios = row.displayUnitRatios;
    return {
      display: this.uomConversionsService.toDisplayUomQuantities(
        _.pick(row, [
          'primaryQty',
          'allocatedPrimaryQty',
          'orderedPrimaryQty',
          'inTransitPrimaryQty',
          'receivedPrimaryQty',
          'invoicedPrimaryQty',
        ]),
        ratios,
      ),
      suppliers: row.suppliers.map((supplier) =>
        PurchaseItemSupplierProgressDto.from(
          supplier,
          this.uomConversionsService.toDisplayUomQuantities(
            _.pick(supplier, ['allocated', 'ordered', 'inTransit', 'received', 'invoiced']),
            ratios,
          ),
        ),
      ),
    };
  }

  // Shapes the allocations of the given items with their supplier, where each stands, whether it may change and what one
  // of our sites asks for it
  private async describeAllocations(
    purchase: PurchaseRow,
    items: Pick<PurchaseItemRow, 'id' | 'siteId' | 'defaultOrderDate'>[],
    sites: NatsSiteContext[],
    supply: SupplyPriceScope,
  ): Promise<PurchaseSourcingAllocationDto[]> {
    const allocations = await this.allocationsService.findByItemIds(items.map((item) => item.id));
    const supplyPrices = await this.purchasesAllocationsService.findSupplyPrices(allocations, items, sites, supply);
    return allocations.map((allocation, index) =>
      PurchaseSourcingAllocationDto.fromAllocation(
        allocation,
        this.allocationsService.isEditable(purchase, allocation),
        supplyPrices[index],
      ),
    );
  }
}
