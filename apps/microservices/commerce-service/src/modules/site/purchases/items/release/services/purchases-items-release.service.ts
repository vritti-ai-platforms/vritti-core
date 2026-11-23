import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import {
  type PurchaseItemRow,
  PurchaseItemsDomainRepository,
} from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { PurchaseExchangeRateDto } from '@domain/purchases/dto/request/purchase-exchange-rate.dto';
import type { PurchaseItemIdsDto } from '@domain/purchases/dto/request/purchase-item-ids.dto';
import type { ReleasePurchaseItemsDto } from '@domain/purchases/dto/request/release-purchase-items.dto';
import { type PurchaseRow, PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import { SupplierEnrollmentsDomainService } from '@domain/supplier-enrollments/services/supplier-enrollments.service';
import { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { PurchaseOrderStatusValues, type PurchaseType } from '@/db/schema';
import {
  type DraftOrderRef,
  type OrderingSite,
  PurchaseOrderingService,
} from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import type { PurchaseReleasePreviewDto } from '../dto/entity/purchase-release-preview.dto';

export interface PurchaseReleaseSite {
  leCurrencyCode: string;
  siteTimezone?: string;
  userId: string | null;
}

interface ReleaseCandidates {
  purchase: PurchaseRow;
  items: PurchaseItemRow[];
  allocations: OrderingAllocationRow[];
  problems: Map<string, string[]>;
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
    private readonly supplierEnrollmentsService: SupplierEnrollmentsDomainService,
    private readonly supplierQuotationsService: SupplierQuotationsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly purchasingRulesService: PurchasingRulesService,
    private readonly orderingService: PurchaseOrderingService,
  ) {}

  // Releases fully allocated items of an open purchase for ordering, refused whole naming each item that cannot be
  // released and why: its suppliers are actively enrolled and purchasable at the site, the site carries and buys the
  // item from them, it has the quotations the purchase requires and every allocation is priced unless its supplier's
  // invoice prices it. In one transaction the items are stamped released and the allocations of suppliers that order on
  // purchase orders join their supplier's open draft PO in their currency; direct purchases and receipts wait to be
  // received
  release(dto: ReleasePurchaseItemsDto, site: PurchaseReleaseSite): Promise<SuccessResponseDto> {
    return this.releaseAcrossPurchases([{ id: dto.id, itemIds: dto.itemIds }], dto.exchangeRates, site);
  }

  // Releases items of several open purchases at once as release does for one: every item is checked first and the whole
  // release refused naming each item that cannot go, then in one transaction the items are stamped released and the
  // allocations that order first join their suppliers' open drafts at each purchase's site
  async releaseAcrossPurchases(
    groups: PurchaseItemIdsDto[],
    exchangeRates: PurchaseExchangeRateDto[] | undefined,
    site: PurchaseReleaseSite,
  ): Promise<SuccessResponseDto> {
    const candidates: ReleaseCandidates[] = [];
    for (const group of groups) candidates.push(await this.findCandidates(group));
    const problems = new Map(candidates.flatMap((candidate) => [...candidate.problems.entries()]));
    if (problems.size > 0) {
      throw new ConflictException({
        label: 'Items Need Attention',
        detail: `${pluralize('selected item', problems.size, true)} cannot be released; fix or untick them and release again.`,
        errors: [...problems.entries()].map(([itemId, messages]) => ({
          field: `itemIds.${itemId}`,
          message: messages.join('; '),
        })),
      });
    }
    for (const candidate of candidates) await this.assertBuyable(candidate.purchase, candidate.allocations);
    const allocations = candidates.flatMap((candidate) => candidate.allocations);
    const orderings = Object.entries(_.groupBy(candidates, (candidate) => candidate.purchase.siteId)).map(
      ([siteId, ofSite]) => ({
        ordered: ofSite
          .flatMap((candidate) => candidate.allocations)
          .filter((allocation) => this.orderingService.ordersFirst(allocation.purchaseType)),
        ordering: this.orderingSiteOf(siteId, exchangeRates, site),
      }),
    );
    const plans = (
      await Promise.all(orderings.map(({ ordered, ordering }) => this.orderingService.planDrafts(ordered, ordering)))
    ).flat();
    this.orderingService.assertRatesGiven(
      plans.filter((plan) => plan.needsRate).map((plan) => plan.currencyCode),
      new Map((exchangeRates ?? []).map((rate) => [rate.currencyCode, rate.rate])),
      site.leCurrencyCode,
    );

    const drafts = await this.database.runInTransaction(async () => {
      for (const candidate of candidates) {
        await this.itemsService.release(
          candidate.purchase,
          candidate.items.map((item) => item.id),
          site.userId,
        );
      }
      const joined: DraftOrderRef[] = [];
      for (const { ordered, ordering } of orderings) {
        joined.push(...(await this.orderingService.addAllocations(ordered, ordering)));
      }
      return joined;
    });
    const itemCount = _.sumBy(candidates, (candidate) => candidate.items.length);
    const waitingCount = _.uniq(
      allocations
        .filter((allocation) => !this.orderingService.ordersFirst(allocation.purchaseType))
        .map((allocation) => allocation.purchaseItemId),
    ).length;
    const where =
      candidates.length === 1
        ? `"${candidates[0].purchase.purchaseNumber}"`
        : pluralize('purchase', candidates.length, true);
    this.logger.log(`purchases.items.release — ${where}, items: ${itemCount}`);
    const draftNumbers = _.uniq(drafts.map((draft) => (draft.isNew ? `${draft.poNumber} (new)` : draft.poNumber)));
    return {
      success: true,
      message: [
        `${pluralize('item', itemCount, true)} released on ${where}.`,
        draftNumbers.length > 0
          ? `On draft ${pluralize('purchase order', draftNumbers.length)} ${draftNumbers.join(', ')}.`
          : '',
        waitingCount > 0 ? `${pluralize('item', waitingCount, true)} wait to be received directly.` : '',
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // Takes released items back to allocating while nothing of them is past a draft PO: their schedule lines come off the
  // drafts (a draft left empty is deleted) and their release is cleared, in one transaction
  async unrelease(dto: PurchaseItemIdsDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesRepository.assertOpen(purchase, 'Cannot Unrelease');
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(purchase.id, dto.itemIds);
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
      return pastDraft ? [{ field: `itemIds.${item.id}`, message: `On ${pastDraft.poNumber} past its draft` }] : [];
    });
    if (errors.length > 0) {
      throw new ConflictException({
        label: 'Items Need Attention',
        detail: `${pluralize('selected item', errors.length, true)} cannot be unreleased; cancel what is ordered of them on the purchase order instead.`,
        errors,
      });
    }
    const drafted = scheduleLines.filter((scheduleLine) => scheduleLine.poStatus === PurchaseOrderStatusValues.DRAFT);

    const change = await this.database.runInTransaction(async () => {
      const removed = await this.orderingService.removeScheduleLines(drafted);
      await this.itemsService.unrelease(
        purchase,
        items.map((item) => item.id),
      );
      return removed;
    });
    this.logger.log(`purchases.items.unrelease — ${purchase.purchaseNumber}, items: ${items.length}`);
    return {
      success: true,
      message: `${pluralize('item', items.length, true)} on "${purchase.purchaseNumber}" back to allocating.${
        change.deletedOrderNumbers.length > 0
          ? ` Draft ${pluralize('purchase order', change.deletedOrderNumbers.length)} ${change.deletedOrderNumbers.join(', ')} left empty and deleted.`
          : ''
      }`,
    };
  }

  // Previews a release: per supplier and currency the open draft PO the items join or that a new one is made and whether
  // it needs a rate, the items that wait to be received directly, and what keeps each item from being released
  async findReleasePreview(dto: PurchaseItemIdsDto, site: PurchaseReleaseSite): Promise<PurchaseReleasePreviewDto> {
    const { purchase, allocations, problems } = await this.findCandidates(dto);
    const ordering = this.orderingSiteOf(purchase.siteId, undefined, site);
    const ordered = allocations.filter((allocation) => this.orderingService.ordersFirst(allocation.purchaseType));
    const plans = await this.orderingService.planDrafts(ordered, ordering);
    const allocationsById = _.keyBy(allocations, 'id');
    return {
      drafts: plans.map((plan) => ({
        supplierId: plan.supplierId,
        supplierName: allocationsById[plan.allocationIds[0]]?.supplierName ?? '',
        currencyCode: plan.currencyCode,
        purchaseOrderId: plan.draft?.id ?? null,
        poNumber: plan.draft?.poNumber ?? null,
        isNew: plan.draft === null,
        needsRate: plan.needsRate,
        itemIds: _.uniq(plan.allocationIds.map((allocationId) => allocationsById[allocationId].purchaseItemId)),
      })),
      ratesNeeded: _.uniq(plans.filter((plan) => plan.needsRate).map((plan) => plan.currencyCode)),
      waitingItemIds: _.uniq(
        allocations
          .filter((allocation) => !this.orderingService.ordersFirst(allocation.purchaseType))
          .map((allocation) => allocation.purchaseItemId),
      ),
      blockers: [...problems.entries()].map(([itemId, messages]) => ({ itemId, problems: messages })),
    };
  }

  // Loads the purchase, the named items and their allocations, and works out what keeps each item from being released
  private async findCandidates(dto: PurchaseItemIdsDto): Promise<ReleaseCandidates> {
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
    const problems = await this.findProblems(purchase, items, allocations);
    return { purchase, items, allocations, problems };
  }

  // Names what keeps each item from being released, keyed by item; an item missing from the map may be released
  private async findProblems(
    purchase: PurchaseRow,
    items: PurchaseItemRow[],
    allocations: OrderingAllocationRow[],
  ): Promise<Map<string, string[]>> {
    const problems = new Map<string, string[]>();
    const add = (itemId: string, message: string) => problems.set(itemId, [...(problems.get(itemId) ?? []), message]);
    const allocationsOf = _.groupBy(allocations, 'purchaseItemId');
    const supplierIds = _.uniq(allocations.map((allocation) => allocation.supplierId));
    const [snapshots, blocked, unsourced, quoting] = await Promise.all([
      Promise.all(
        supplierIds.map((supplierId) =>
          this.supplierEnrollmentsService.findPurchasingSnapshot(supplierId, purchase.siteId),
        ),
      ),
      this.inventoryItemSitesRepository.findBlockedItemIds(
        items.map((item) => item.inventoryItemId),
        purchase.siteId,
      ),
      Promise.all(
        supplierIds.map((supplierId) =>
          this.purchasingRulesService.findUnsourcedItemIds(
            supplierId,
            purchase.siteId,
            allocations
              .filter((allocation) => allocation.supplierId === supplierId)
              .map((allocation) => allocation.inventoryItemId),
          ),
        ),
      ),
      purchase.quotationsRequired
        ? this.supplierQuotationsService.countQuotingSuppliersByItem(
            purchase.id,
            purchase.siteId,
            items.map((item) => item.id),
            this.orderingService.todayAt(),
          )
        : Promise.resolve(new Map<string, number>()),
    ]);
    const snapshotOf = new Map(supplierIds.map((supplierId, index) => [supplierId, snapshots[index]]));
    const unsourcedOf = new Map(supplierIds.map((supplierId, index) => [supplierId, unsourced[index]]));
    const blockedItemIds = new Set(blocked);

    for (const item of items) {
      if (item.releasedAt !== null) {
        add(item.id, 'Already released');
        continue;
      }
      if (new Decimal(item.allocatedPrimaryQty).lt(item.primaryQty)) add(item.id, 'Not fully allocated');
      if (blockedItemIds.has(item.inventoryItemId)) add(item.id, 'Purchasing blocked at this site');
      if (purchase.quotationsRequired && (quoting.get(item.id) ?? 0) < purchase.minQuotations) {
        add(item.id, `Fewer than ${pluralize('posted quotation', purchase.minQuotations, true)}`);
      }
      for (const allocation of allocationsOf[item.id] ?? []) {
        const snapshot = snapshotOf.get(allocation.supplierId);
        const supplierProblem = this.supplierEnrollmentsService.purchasableProblemOf(snapshot);
        if (supplierProblem) add(item.id, `${allocation.supplierName}: ${supplierProblem}`);
        if (unsourcedOf.get(allocation.supplierId)?.has(item.inventoryItemId)) {
          add(item.id, `Not one of ${allocation.supplierName}'s items`);
        }
        if (snapshot && allocation.unitPrice === null && !this.allowsUnpriced(snapshot.purchaseType)) {
          add(item.id, `Unpriced for ${allocation.supplierName}`);
        }
      }
    }
    return problems;
  }

  // Rejects buying what the site does not carry or has blocked, or from a supplier its rules do not allow for an item in
  // the allocated unit, as a last check across every allocation
  private async assertBuyable(purchase: PurchaseRow, allocations: OrderingAllocationRow[]): Promise<void> {
    await this.inventoryItemSitesRepository.canPurchaseAtSite(
      _.uniq(allocations.map((allocation) => allocation.inventoryItemId)),
      'itemIds',
      purchase.siteId,
    );
    for (const [supplierId, ofSupplier] of Object.entries(_.groupBy(allocations, 'supplierId'))) {
      await this.purchasingRulesService.assertSourced(supplierId, purchase.siteId, ofSupplier, 'itemIds');
    }
  }

  // Gathers where a release orders: a purchase's site, today there and the rates given for foreign currencies
  private orderingSiteOf(
    siteId: string,
    exchangeRates: PurchaseExchangeRateDto[] | undefined,
    site: PurchaseReleaseSite,
  ): OrderingSite {
    return {
      siteId,
      leCurrencyCode: site.leCurrencyCode,
      siteTimezone: site.siteTimezone,
      exchangeRates: new Map((exchangeRates ?? []).map((rate) => [rate.currencyCode, rate.rate])),
    };
  }

  // Whether a purchase type may stay unpriced until its supplier invoice prices it
  private allowsUnpriced(purchaseType: PurchaseType): boolean {
    return PurchaseOrdersDomainService.allowsUnpriced(purchaseType);
  }
}
