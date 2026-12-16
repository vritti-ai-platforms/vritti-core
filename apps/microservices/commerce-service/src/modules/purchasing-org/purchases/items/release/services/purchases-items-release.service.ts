import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import {
  type PurchaseItemRow,
  PurchaseItemsDomainRepository,
} from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import type { PurchaseExchangeRateDto } from '@domain/purchases/dto/request/purchase-exchange-rate.dto';
import type { PurchaseItemIdsDto } from '@domain/purchases/dto/request/purchase-item-ids.dto';
import type { ReleasePurchaseItemsDto } from '@domain/purchases/dto/request/release-purchase-items.dto';
import { type PurchaseRow, PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import {
  allowsUnpriced,
  PurchaseOrderStatusValues,
  receivedDirectly,
  SiteItemStatusValues,
  transfersStock,
} from '@/db/schema';
import {
  type DraftOrderRef,
  type OrderingSite,
  PurchaseOrderingService,
} from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import {
  StockTransferOrderingService,
  type TransferDraftRef,
} from '@/modules/site/purchase-ordering/services/stock-transfer-ordering.service';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import {
  PurchaseReleaseDraftKindValues,
  type PurchaseReleaseMissingLegalEntityDto,
  type PurchaseReleasePreviewDto,
} from '../dto/entity/purchase-release-preview.dto';

export interface PurchaseReleaseContext {
  sites: NatsSiteContext[];
  userId: string | null;
  purchasingGroupIds?: string;
}

interface ItemProblems {
  messages: string[];
  missingLegalEntities: PurchaseReleaseMissingLegalEntityDto[];
}

interface ReleaseCandidates {
  purchase: PurchaseRow;
  items: PurchaseItemRow[];
  allocations: OrderingAllocationRow[];
  problems: Map<string, ItemProblems>;
}

interface SiteOrdering {
  ordered: OrderingAllocationRow[];
  transferred: OrderingAllocationRow[];
  ordering: OrderingSite;
}

@Injectable()
export class PurchasesItemsReleaseService {
  private readonly logger = new Logger(PurchasesItemsReleaseService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly purchaseItemsRepository: PurchaseItemsDomainRepository,
    private readonly itemsService: PurchaseItemsDomainService,
    private readonly allocationsService: PurchaseItemAllocationsDomainService,
    private readonly scheduleLinesService: PurchaseOrderScheduleLinesDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly supplierQuotationsService: SupplierQuotationsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly purchasingRulesService: PurchasingRulesService,
    private readonly orderingService: PurchaseOrderingService,
    private readonly transferOrderingService: StockTransferOrderingService,
  ) {}

  // Releases fully allocated items of an open purchase for ordering, refused whole naming each item that cannot be
  // released and why: its suppliers are orderable at the item's site on their purchasing-org terms and enrolled in the
  // site's legal entity, the site carries and buys the item from them, it has the quotations the purchase requires and
  // every allocation is priced unless its supplier's invoice prices it. In one transaction the items are stamped released,
  // the allocations of suppliers that order on purchase orders join the open draft PO of their item's site, supplier,
  // purchasing group and currency in the site's legal entity, and those of our own sites join the draft stock transfer of
  // their item's site, supplier and purchasing group; direct purchases and receipts wait to be received
  release(dto: ReleasePurchaseItemsDto, context: PurchaseReleaseContext): Promise<SuccessResponseDto> {
    return this.releaseAcrossPurchases([{ id: dto.id, itemIds: dto.itemIds }], dto.exchangeRates, context);
  }

  // Releases items of several open purchases at once as release does for one: every item is checked first and the whole
  // release refused naming each item that cannot go, then in one transaction the items are stamped released and the
  // allocations that order first join their draft POs and those to our own sites their draft transfers, site by site
  async releaseAcrossPurchases(
    groups: PurchaseItemIdsDto[],
    exchangeRates: PurchaseExchangeRateDto[] | undefined,
    context: PurchaseReleaseContext,
  ): Promise<SuccessResponseDto> {
    const candidates: ReleaseCandidates[] = [];
    for (const group of groups) candidates.push(await this.findCandidates(group, context));
    const problems = new Map(candidates.flatMap((candidate) => [...candidate.problems.entries()]));
    if (problems.size > 0) {
      throw new ConflictException({
        label: 'Items Need Attention',
        detail: `${pluralize('selected item', problems.size, true)} cannot be released; fix or untick them and release again.`,
        errors: [...problems.entries()].map(([itemId, problem]) => ({
          field: `itemIds.${itemId}`,
          message: problem.messages.join('; '),
        })),
      });
    }
    const allocations = candidates.flatMap((candidate) => candidate.allocations);
    await this.assertBuyable(allocations);
    const orderings = this.orderingsOf(allocations, exchangeRates, context);
    const plans = (
      await Promise.all(orderings.map(({ ordered, ordering }) => this.orderingService.planDrafts(ordered, ordering)))
    ).flat();
    for (const ordering of _.uniqBy(
      orderings.map((siteOrdering) => siteOrdering.ordering),
      'leCurrencyCode',
    )) {
      this.orderingService.assertRatesGiven(
        plans
          .filter((plan) => plan.needsRate && plan.leCurrencyCode === ordering.leCurrencyCode)
          .map((plan) => plan.currencyCode),
        ordering.exchangeRates ?? new Map(),
        ordering.leCurrencyCode,
      );
    }

    const drafts = await this.database.runInTransaction(async () => {
      for (const candidate of candidates) {
        await this.itemsService.release(
          candidate.purchase,
          candidate.items.map((item) => item.id),
          context.userId,
        );
      }
      const orders: DraftOrderRef[] = [];
      const transfers: TransferDraftRef[] = [];
      for (const { ordered, transferred, ordering } of orderings) {
        orders.push(...(await this.orderingService.addAllocations(ordered, ordering)));
        transfers.push(...(await this.transferOrderingService.addAllocations(transferred, ordering)));
      }
      return { orders, transfers };
    });
    const itemCount = _.sumBy(candidates, (candidate) => candidate.items.length);
    const waitingCount = _.uniq(
      allocations
        .filter((allocation) => allocation.purchaseType !== null && receivedDirectly(allocation.purchaseType))
        .map((allocation) => allocation.purchaseItemId),
    ).length;
    const where =
      candidates.length === 1
        ? `"${candidates[0].purchase.purchaseNumber}"`
        : pluralize('purchase', candidates.length, true);
    this.logger.log(
      `purchases.items.release — ${where}, items: ${itemCount}, draft POs: ${drafts.orders.length}, draft transfers: ${drafts.transfers.length}`,
    );
    const draftNumbers = _.uniq(
      drafts.orders.map((draft) => (draft.isNew ? `${draft.poNumber} (new)` : draft.poNumber)),
    );
    const transferNumbers = _.uniq(
      drafts.transfers.map((draft) => (draft.isNew ? `${draft.transferNumber} (new)` : draft.transferNumber)),
    );
    return {
      success: true,
      message: [
        `${pluralize('item', itemCount, true)} released on ${where}.`,
        draftNumbers.length > 0
          ? `On draft ${pluralize('purchase order', draftNumbers.length)} ${draftNumbers.join(', ')}.`
          : '',
        transferNumbers.length > 0
          ? `On draft ${pluralize('stock transfer', transferNumbers.length)} ${transferNumbers.join(', ')}.`
          : '',
        waitingCount > 0 ? `${pluralize('item', waitingCount, true)} wait to be received directly.` : '',
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // Takes released items back to allocating while nothing of them is past a draft PO or draft stock transfer: their
  // schedule lines come off the draft POs and their transfer lines off the draft transfers (a draft left empty is
  // deleted) and their release is cleared, in one transaction
  async unrelease(dto: PurchaseItemIdsDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesRepository.assertOpen(purchase, 'Cannot Unrelease');
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(purchase.id, dto.itemIds);
    this.itemsService.assertCallersGroup(items);
    const allocations = await this.allocationsService.findForOrdering({ purchaseId: purchase.id });
    const allocationItem = new Map(
      allocations
        .filter((allocation) => dto.itemIds.includes(allocation.purchaseItemId))
        .map((allocation) => [allocation.id, allocation.purchaseItemId]),
    );
    const scheduleLines = (await this.scheduleLinesService.findForPurchase(purchase.id)).filter(
      (scheduleLine) =>
        scheduleLine.purchaseItemAllocationId !== null && allocationItem.has(scheduleLine.purchaseItemAllocationId),
    );
    const transferLines = await this.transferOrderingService.findAllocatedLines([...allocationItem.keys()]);
    const isLive = (status: string) =>
      status !== PurchaseOrderStatusValues.CANCELLED && status !== PurchaseOrderStatusValues.REJECTED;
    const errors = items.flatMap((item) => {
      if (item.releasedAt === null) return [{ field: `itemIds.${item.id}`, message: 'Not released' }];
      const pastDraft = scheduleLines.find(
        (scheduleLine) =>
          allocationItem.get(scheduleLine.purchaseItemAllocationId ?? '') === item.id &&
          scheduleLine.poStatus !== PurchaseOrderStatusValues.DRAFT &&
          isLive(scheduleLine.poStatus) &&
          new Decimal(scheduleLine.primaryUomQty).gt(scheduleLine.cancelledPrimaryQty),
      );
      if (pastDraft) return [{ field: `itemIds.${item.id}`, message: `On ${pastDraft.poNumber} past its draft` }];
      const requested = transferLines.find(
        (line) =>
          allocationItem.get(line.purchaseItemAllocationId) === item.id &&
          this.transferOrderingService.isPastDraft(line),
      );
      return requested
        ? [{ field: `itemIds.${item.id}`, message: `On ${requested.transferNumber}, already requested` }]
        : [];
    });
    if (errors.length > 0) {
      throw new ConflictException({
        label: 'Items Need Attention',
        detail: `${pluralize('selected item', errors.length, true)} cannot be unreleased; cancel what is ordered of them on the purchase order or stock transfer instead.`,
        errors,
      });
    }
    const drafted = scheduleLines.filter((scheduleLine) => scheduleLine.poStatus === PurchaseOrderStatusValues.DRAFT);

    const change = await this.database.runInTransaction(async () => {
      const removed = await this.orderingService.removeScheduleLines(drafted);
      const removedTransfers = await this.transferOrderingService.removeDraftLines(transferLines);
      await this.itemsService.unrelease(
        purchase,
        items.map((item) => item.id),
      );
      return { ...removed, deletedTransferNumbers: removedTransfers.deletedTransferNumbers };
    });
    this.logger.log(`purchases.items.unrelease — ${purchase.purchaseNumber}, items: ${items.length}`);
    return {
      success: true,
      message: [
        `${pluralize('item', items.length, true)} on "${purchase.purchaseNumber}" back to allocating.`,
        change.deletedOrderNumbers.length > 0
          ? `Draft ${pluralize('purchase order', change.deletedOrderNumbers.length)} ${change.deletedOrderNumbers.join(', ')} left empty and deleted.`
          : '',
        change.deletedTransferNumbers.length > 0
          ? `Draft ${pluralize('stock transfer', change.deletedTransferNumbers.length)} ${change.deletedTransferNumbers.join(', ')} left empty and deleted.`
          : '',
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // Previews a release: per site, supplier, purchasing group and currency the open draft PO the items join or that a new
  // one is made in the site's legal entity and whether it needs a rate, per site, internal supplier and purchasing group
  // the draft stock transfer they join or that a new one is made, the items that wait to be received directly, and what
  // keeps each item from being released, naming the legal entities a supplier is not enrolled in
  async findReleasePreview(
    dto: PurchaseItemIdsDto,
    context: PurchaseReleaseContext,
  ): Promise<PurchaseReleasePreviewDto> {
    const { allocations, problems } = await this.findCandidates(dto, context);
    const orderings = this.orderingsOf(allocations, undefined, context);
    const plans = (
      await Promise.all(orderings.map(({ ordered, ordering }) => this.orderingService.planDrafts(ordered, ordering)))
    ).flat();
    const transferPlans = await this.transferOrderingService.planDrafts(
      orderings.flatMap((siteOrdering) => siteOrdering.transferred),
    );
    const allocationsById = _.keyBy(allocations, 'id');
    const itemIdsOf = (allocationIds: string[]) =>
      _.uniq(allocationIds.map((allocationId) => allocationsById[allocationId].purchaseItemId));
    const ratesNeeded = plans
      .filter((plan) => plan.needsRate)
      .map((plan) => ({ currencyCode: plan.currencyCode, toCurrencyCode: plan.leCurrencyCode }));
    return {
      drafts: [
        ...plans.map((plan) => ({
          kind: PurchaseReleaseDraftKindValues.PURCHASE_ORDER,
          siteId: plan.siteId,
          legalEntityId: plan.legalEntityId,
          supplierId: plan.supplierId,
          supplierName: allocationsById[plan.allocationIds[0]].supplierName,
          purchasingGroupId: plan.purchasingGroupId,
          currencyCode: plan.currencyCode,
          orderDate: plan.fixedOrderDate,
          purchaseOrderId: plan.draft?.id ?? null,
          poNumber: plan.draft?.poNumber ?? null,
          isNew: plan.draft === null,
          needsRate: plan.needsRate,
          itemIds: itemIdsOf(plan.allocationIds),
        })),
        ...transferPlans.map((plan) => ({
          kind: PurchaseReleaseDraftKindValues.STOCK_TRANSFER,
          siteId: plan.siteId,
          supplierId: plan.supplierId,
          supplierName: allocationsById[plan.allocationIds[0]].supplierName,
          supplyingSiteId: plan.supplyingSiteId,
          purchasingGroupId: plan.purchasingGroupId,
          stockTransferId: plan.draft?.id ?? null,
          transferNumber: plan.draft?.transferNumber ?? null,
          isNew: plan.draft === null,
          itemIds: itemIdsOf(plan.allocationIds),
        })),
      ],
      ratesNeeded: _.uniqBy(ratesNeeded, (rate) => `${rate.currencyCode}|${rate.toCurrencyCode}`),
      waitingItemIds: _.uniq(
        allocations
          .filter((allocation) => allocation.purchaseType !== null && receivedDirectly(allocation.purchaseType))
          .map((allocation) => allocation.purchaseItemId),
      ),
      blockers: [...problems.entries()].map(([itemId, problem]) => ({
        itemId,
        problems: problem.messages,
        missingLegalEntities: problem.missingLegalEntities,
      })),
    };
  }

  // Whether the caller may order for a purchasing group: the row has none, or the caller is limited to no groups or to it
  isCallerGroup(purchasingGroupId: string, context: PurchaseReleaseContext): boolean {
    if (!context.purchasingGroupIds) return true;
    return context.purchasingGroupIds.split(',').includes(purchasingGroupId);
  }

  // Loads the purchase, the named items and their allocations, and works out what keeps each item from being released
  private async findCandidates(dto: PurchaseItemIdsDto, context: PurchaseReleaseContext): Promise<ReleaseCandidates> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesRepository.assertOpen(purchase, 'Cannot Release');
    if (purchase.receivingClosedAt) {
      throw new ConflictException({
        label: 'Cannot Release',
        detail: `"${purchase.purchaseNumber}" is closed for receiving, so nothing more is released on it.`,
      });
    }
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(purchase.id, dto.itemIds);
    const allocations = (await this.allocationsService.findForOrdering({ purchaseId: purchase.id })).filter(
      (allocation) => dto.itemIds.includes(allocation.purchaseItemId),
    );
    const problems = await this.findProblems(purchase, items, allocations, context);
    return { purchase, items, allocations, problems };
  }

  // Names what keeps each item from being released, keyed by item; an item missing from the map may be released. Each
  // item is checked at its own site: the supplier's terms in force there, the site's block and sourcing rules, the
  // quotations posted for it, and that the supplier is enrolled in the site's legal entity, which bills what it orders;
  // a stock transfer from one of our sites needs no enrollment there but the supplying site must still carry the item
  // unblocked
  private async findProblems(
    purchase: PurchaseRow,
    items: PurchaseItemRow[],
    allocations: OrderingAllocationRow[],
    context: PurchaseReleaseContext,
  ): Promise<Map<string, ItemProblems>> {
    const problems = new Map<string, ItemProblems>();
    const problemsOf = (itemId: string) => {
      const existing = problems.get(itemId) ?? { messages: [], missingLegalEntities: [] };
      problems.set(itemId, existing);
      return existing;
    };
    const add = (itemId: string, message: string) => problemsOf(itemId).messages.push(message);
    const allocationsOf = _.groupBy(allocations, 'purchaseItemId');
    const siteIds = _.uniq(items.map((item) => item.siteId));
    const supplierSites = _.uniqBy(allocations, (allocation) => `${allocation.supplierId}|${allocation.siteId}`);
    const termsKey = (supplierId: string, siteId: string) => `${supplierId}|${siteId}`;
    const supplyingSites = _.uniq(
      allocations.flatMap((allocation) => (allocation.supplyingSiteId === null ? [] : [allocation.supplyingSiteId])),
    );
    const [terms, blocked, unsourced, quoting, supplied] = await Promise.all([
      Promise.all(
        supplierSites.map((allocation) =>
          this.supplierTermsService.findPurchasingSnapshot(allocation.supplierId, allocation.siteId, {
            purchasingOrganizationId: purchase.purchasingOrganizationId,
            legalEntityId: context.sites.find((site) => site.siteId === allocation.siteId)?.legalEntityId,
          }),
        ),
      ),
      Promise.all(
        siteIds.map((siteId) =>
          this.inventoryItemSitesRepository.findBlockedItemIds(
            items.filter((item) => item.siteId === siteId).map((item) => item.inventoryItemId),
            siteId,
          ),
        ),
      ),
      Promise.all(
        supplierSites.map((supplierSite) =>
          this.purchasingRulesService.findUnsourcedItemIds(
            supplierSite.supplierId,
            supplierSite.siteId,
            allocations
              .filter(
                (allocation) =>
                  allocation.supplierId === supplierSite.supplierId && allocation.siteId === supplierSite.siteId,
              )
              .map((allocation) => ({
                inventoryItemId: allocation.inventoryItemId,
                onDate: allocation.orderDate ?? allocation.neededBy,
              })),
          ),
        ),
      ),
      purchase.quotationsRequired
        ? Promise.all(
            Object.entries(_.groupBy(items, (item) => this.orderDayOf(item, context))).map(([day, ofDay]) =>
              this.supplierQuotationsService.countQuotingSuppliersByItem(
                purchase.id,
                ofDay.map((item) => item.id),
                day,
              ),
            ),
          )
        : Promise.resolve([] as Map<string, number>[]),
      Promise.all(
        supplyingSites.map((siteId) =>
          this.inventoryItemSitesRepository.findPurchasingAtSite(
            allocations
              .filter((allocation) => allocation.supplyingSiteId === siteId)
              .map((allocation) => allocation.inventoryItemId),
            siteId,
          ),
        ),
      ),
    ]);
    const suppliedAt = new Map(
      supplyingSites.flatMap((siteId, index) =>
        supplied[index].map((row) => [`${siteId}|${row.inventoryItemId}`, row.siteItemStatus] as const),
      ),
    );
    const termsOf = new Map(
      supplierSites.map((allocation, index) => [termsKey(allocation.supplierId, allocation.siteId), terms[index]]),
    );
    const unsourcedOf = new Map(
      supplierSites.map((allocation, index) => [termsKey(allocation.supplierId, allocation.siteId), unsourced[index]]),
    );
    const blockedAtSite = new Set(
      siteIds.flatMap((siteId, index) => blocked[index].map((inventoryItemId) => `${siteId}|${inventoryItemId}`)),
    );
    const quotingOf = new Map(quoting.flatMap((counts) => [...counts.entries()]));

    for (const item of items) {
      if (item.releasedAt !== null) {
        add(item.id, 'Already released');
        continue;
      }
      if (new Decimal(item.allocatedPrimaryQty).lt(item.primaryQty)) add(item.id, 'Not fully allocated');
      if (!this.isCallerGroup(item.purchasingGroupId, context))
        add(item.id, 'Its purchasing group is not one of yours');
      if (blockedAtSite.has(`${item.siteId}|${item.inventoryItemId}`)) add(item.id, 'Purchasing blocked at its site');
      if (purchase.quotationsRequired && (quotingOf.get(item.id) ?? 0) < purchase.minQuotations) {
        add(item.id, `Fewer than ${pluralize('posted quotation', purchase.minQuotations, true)}`);
      }
      for (const allocation of allocationsOf[item.id] ?? []) {
        const supplierTerms = termsOf.get(termsKey(allocation.supplierId, item.siteId));
        if (allocation.supplyingSiteId !== null) {
          const status = suppliedAt.get(`${allocation.supplyingSiteId}|${item.inventoryItemId}`);
          if (!status) add(item.id, `${allocation.supplierName} no longer carries it`);
          else if (status === SiteItemStatusValues.BLOCKED) add(item.id, `Blocked at ${allocation.supplierName}`);
        }
        if (
          supplierTerms?.legalEntityId &&
          !supplierTerms.hasLegalEntityRecord &&
          !transfersStock(supplierTerms.purchaseType)
        ) {
          add(item.id, `${allocation.supplierName} is not enrolled in the legal entity of its site`);
          problemsOf(item.id).missingLegalEntities.push({
            supplierId: allocation.supplierId,
            supplierName: allocation.supplierName,
            legalEntityId: supplierTerms.legalEntityId,
          });
        }
        const supplierProblem = this.supplierTermsService.purchasableProblemOf(
          supplierTerms && { ...supplierTerms, hasLegalEntityRecord: true },
        );
        if (supplierProblem) add(item.id, `${allocation.supplierName}: ${supplierProblem}`);
        if (unsourcedOf.get(termsKey(allocation.supplierId, item.siteId))?.has(item.inventoryItemId)) {
          add(item.id, `Not one of ${allocation.supplierName}'s items`);
        }
        if (supplierTerms && allocation.unitPrice === null && !allowsUnpriced(supplierTerms.purchaseType)) {
          add(item.id, `Unpriced for ${allocation.supplierName}`);
        }
      }
    }
    return problems;
  }

  // Rejects buying what an item's site does not carry or has blocked, or from a supplier the site's rules do not allow
  // for an item in the allocated unit, as a last check across every allocation
  private async assertBuyable(allocations: OrderingAllocationRow[]): Promise<void> {
    for (const [siteId, ofSite] of Object.entries(_.groupBy(allocations, 'siteId'))) {
      await this.inventoryItemSitesRepository.canPurchaseAtSite(
        _.uniq(ofSite.map((allocation) => allocation.inventoryItemId)),
        'itemIds',
        siteId,
      );
      for (const [supplierId, ofSupplier] of Object.entries(_.groupBy(ofSite, 'supplierId'))) {
        await this.purchasingRulesService.assertSourced(
          supplierId,
          siteId,
          ofSupplier.map((allocation) => ({
            inventoryItemId: allocation.inventoryItemId,
            uomId: allocation.uomId,
            onDate: allocation.orderDate ?? allocation.neededBy,
          })),
          'itemIds',
        );
      }
    }
  }

  // The day an item's quotations count on: its default order date, else when it is needed, else today at its site
  private orderDayOf(item: PurchaseItemRow, context: PurchaseReleaseContext): string {
    return this.allocationsService.orderDayOf(
      item.defaultOrderDate,
      item.neededBy,
      this.orderingService.todayAt(
        this.purchasesRepository.requireSiteOf(context.sites, item.siteId, 'itemIds').timezone || undefined,
      ),
    );
  }

  // Splits the allocations that order first and those our own sites supply by transfer by their item's site, each with
  // where it orders: the site's legal entity, its currency and timezone, and the rates given into that currency
  private orderingsOf(
    allocations: OrderingAllocationRow[],
    exchangeRates: PurchaseExchangeRateDto[] | undefined,
    context: PurchaseReleaseContext,
  ): SiteOrdering[] {
    const placed = allocations.filter(
      (allocation) =>
        this.orderingService.ordersFirst(allocation.purchaseType) ||
        this.transferOrderingService.transfersStock(allocation.purchaseType),
    );
    return Object.entries(_.groupBy(placed, 'siteId')).map(([siteId, ofSite]) => {
      const site = this.purchasesRepository.requireSiteOf(context.sites, siteId, 'itemIds');
      return {
        ordered: ofSite.filter((allocation) => this.orderingService.ordersFirst(allocation.purchaseType)),
        transferred: ofSite.filter((allocation) =>
          this.transferOrderingService.transfersStock(allocation.purchaseType),
        ),
        ordering: {
          siteId,
          legalEntityId: site.legalEntityId,
          leCurrencyCode: site.currencyCode,
          siteTimezone: site.timezone || undefined,
          exchangeRates: this.orderingService.ratesInto(exchangeRates, site.currencyCode),
        },
      };
    });
  }
}
