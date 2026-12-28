import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { OrderingAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainService } from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import {
  type PurchaseItemRow,
  PurchaseItemsDomainRepository,
} from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import { PurchaseOrderScheduleLinesDomainService } from '@domain/purchase-order-items/services/purchase-order-schedule-lines.service';
import type { PurchaseAllocationIdsDto } from '@domain/purchases/dto/request/purchase-allocation-ids.dto';
import type { PurchaseExchangeRateDto } from '@domain/purchases/dto/request/purchase-exchange-rate.dto';
import type { PurchaseItemIdsDto } from '@domain/purchases/dto/request/purchase-item-ids.dto';
import type { ReleasePurchaseAllocationsDto } from '@domain/purchases/dto/request/release-purchase-allocations.dto';
import type { ReleasePurchaseItemsDto } from '@domain/purchases/dto/request/release-purchase-items.dto';
import { type PurchaseRow, PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import type { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import {
  allowsUnpriced,
  isWholeMultiple,
  PurchaseOrderStatusValues,
  receivedDirectly,
  roundUpToMultiple,
  SiteItemStatusValues,
} from '@/db/schema';
import { InternalSupplyService } from '@/modules/site/internal-supply/services/internal-supply.service';
import {
  type DraftOrderRef,
  type OrderingSite,
  PurchaseOrderingService,
} from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import type {
  PurchaseReleaseMissingLegalEntityDto,
  PurchaseReleasePreviewDto,
} from '../dto/entity/purchase-release-preview.dto';

export interface PurchaseReleaseContext {
  sites: NatsSiteContext[];
  // The sites the items are for and those of ours that may supply them, as they buy and sell to each other
  siteTaxContexts: SiteTaxContextDto[];
  userId: string | null;
  purchasingGroupIds?: string;
}

// What keeps an item or an allocation from being released, with the item it belongs to
interface ReleaseProblems {
  itemId: string;
  messages: string[];
  missingLegalEntities: PurchaseReleaseMissingLegalEntityDto[];
}

// One purchase's part of a release: its items concerned, the allocations to release, and what keeps each released unit
// (an item in an item release, an allocation in an allocation release) from going, keyed by its id
interface ReleaseCandidates {
  purchase: PurchaseRow;
  items: PurchaseItemRow[];
  allocations: OrderingAllocationRow[];
  problems: Map<string, ReleaseProblems>;
}

// What the checks found: an item's own problems (its group, its site's block, its quotations) apart from each
// allocation's (its supplier's terms, enrollment, sourcing and price)
interface FoundProblems {
  ofItem: Map<string, string[]>;
  ofAllocation: Map<string, ReleaseProblems>;
}

// Whether a release names items (each releasing all its allocations still to release) or allocations
type ReleaseUnit = 'item' | 'allocation';

const UNIT_FIELD: Record<ReleaseUnit, string> = { item: 'itemIds', allocation: 'allocationIds' };

interface SiteOrdering {
  ordered: OrderingAllocationRow[];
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
    private readonly supplierItemsService: SupplierItemsDomainService,
    private readonly supplierQuotationsService: SupplierQuotationsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly purchasingRulesService: PurchasingRulesService,
    private readonly orderingService: PurchaseOrderingService,
    private readonly internalSupplyService: InternalSupplyService,
  ) {}

  // Releases fully allocated items of an open purchase for ordering: each item's allocations still to release, refused
  // whole naming each item that cannot be released and why — its suppliers are orderable at the item's site on their
  // purchasing-org terms, sell it in the quantity allocated and are enrolled in the site's legal entity, the site carries and buys the item from them, it has the
  // quotations the purchase requires and every allocation is priced unless its supplier's invoice prices it, or the
  // catalog of the company of one of our own sites does, which then has to give it a price. In one
  // transaction the allocations are stamped released and those of suppliers that order on purchase orders (our own sites
  // included) join the open draft PO of their item's site, supplier, purchasing group and currency in the site's legal
  // entity; direct purchases and receipts wait to be received
  release(dto: ReleasePurchaseItemsDto, context: PurchaseReleaseContext): Promise<SuccessResponseDto> {
    return this.releaseAcrossPurchases([{ id: dto.id, itemIds: dto.itemIds }], dto.exchangeRates, context);
  }

  // Releases items of several open purchases at once as release does for one: every item is checked first and the whole
  // release refused naming each item that cannot go
  async releaseAcrossPurchases(
    groups: PurchaseItemIdsDto[],
    exchangeRates: PurchaseExchangeRateDto[] | undefined,
    context: PurchaseReleaseContext,
  ): Promise<SuccessResponseDto> {
    const candidates: ReleaseCandidates[] = [];
    for (const group of groups) candidates.push(await this.findItemCandidates(group, context));
    return this.releaseCandidates(candidates, exchangeRates, context, 'item');
  }

  // Releases the given allocations of an open purchase on their own, as an item release does for all of an item's, without
  // waiting for the item to be fully allocated; refused whole naming each allocation that cannot go and why
  async releaseAllocations(
    dto: ReleasePurchaseAllocationsDto,
    context: PurchaseReleaseContext,
  ): Promise<SuccessResponseDto> {
    const candidates = await this.findAllocationCandidates(dto, context);
    return this.releaseCandidates([candidates], dto.exchangeRates, context, 'allocation');
  }

  // Takes released items back while nothing of them is past a draft PO: every released allocation of each item comes off
  // its draft (a draft left empty is deleted) and its release is cleared, in one transaction
  async unrelease(dto: PurchaseItemIdsDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesRepository.assertOpen(purchase, 'Cannot Unrelease');
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(purchase.id, dto.itemIds);
    this.itemsService.assertCallersGroup(items);
    const allocations = (
      await this.allocationsService.findForOrdering({ purchaseId: purchase.id, released: true })
    ).filter((allocation) => dto.itemIds.includes(allocation.purchaseItemId));
    const releasedItemIds = new Set(allocations.map((allocation) => allocation.purchaseItemId));
    const notReleased = items
      .filter((item) => !releasedItemIds.has(item.id))
      .map((item) => ({ field: `itemIds.${item.id}`, message: 'Not released' }));
    const change = await this.takeBack(purchase, allocations, 'item', notReleased);
    this.logger.log(`purchases.items.unrelease — ${purchase.purchaseNumber}, items: ${items.length}`);
    return {
      success: true,
      message: [
        `${pluralize('item', items.length, true)} on "${purchase.purchaseNumber}" back to allocating.`,
        this.deletedDraftsMessage(change.deletedOrderNumbers),
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // Takes released allocations back on their own while nothing of them is past a draft PO, as unrelease does for all of an
  // item's
  async unreleaseAllocations(dto: PurchaseAllocationIdsDto): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.purchasesRepository.assertOpen(purchase, 'Cannot Unrelease');
    const allocations = await this.allocationsOnPurchase(purchase, dto.allocationIds);
    this.itemsService.assertCallersGroup(
      await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(
        purchase.id,
        _.uniq(allocations.map((allocation) => allocation.purchaseItemId)),
      ),
    );
    const notReleased = allocations
      .filter((allocation) => allocation.releasedAt === null)
      .map((allocation) => ({ field: `allocationIds.${allocation.id}`, message: 'Not released' }));
    const change = await this.takeBack(
      purchase,
      allocations.filter((allocation) => allocation.releasedAt !== null),
      'allocation',
      notReleased,
    );
    this.logger.log(`purchases.allocations.unrelease — ${purchase.purchaseNumber}, allocations: ${allocations.length}`);
    return {
      success: true,
      message: [
        `${pluralize('allocation', allocations.length, true)} on "${purchase.purchaseNumber}" back to allocating.`,
        this.deletedDraftsMessage(change.deletedOrderNumbers),
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // Previews an item release: per site, supplier, purchasing group and currency the open draft PO the items join or that a
  // new one is made in the site's legal entity and whether it needs a rate, the items that wait to be received directly,
  // and what keeps each item from being released, naming the legal entities a supplier is not enrolled in
  async findReleasePreview(
    dto: PurchaseItemIdsDto,
    context: PurchaseReleaseContext,
  ): Promise<PurchaseReleasePreviewDto> {
    return this.previewOf(await this.findItemCandidates(dto, context), 'item', context);
  }

  // Previews an allocation release as findReleasePreview does an item release, what keeps each allocation from going
  async findAllocationReleasePreview(
    dto: PurchaseAllocationIdsDto,
    context: PurchaseReleaseContext,
  ): Promise<PurchaseReleasePreviewDto> {
    return this.previewOf(await this.findAllocationCandidates(dto, context), 'allocation', context);
  }

  // Why the allocations to our own sites can't be priced by the selling company's catalog on their order day for what
  // they still have to order, by allocation; one that can, or that moves with no invoice, is absent
  async findSaleRefusals(
    allocations: OrderingAllocationRow[],
    context: PurchaseReleaseContext,
  ): Promise<Map<string, string>> {
    const fromOwnSites = allocations.flatMap((allocation) =>
      allocation.supplyingSiteId === null ? [] : [{ allocation, supplyingSiteId: allocation.supplyingSiteId }],
    );
    const refusals = await this.internalSupplyService.findPriceRefusals(
      fromOwnSites.map(({ allocation, supplyingSiteId }) => ({
        receivingSiteId: allocation.siteId,
        supplyingSiteId,
        inventoryItemId: allocation.inventoryItemId,
        stockQuantity: this.orderingService.openToOrder(allocation),
        currencyCode: allocation.currencyCode,
        onDate: this.allocationsService.orderDayOf(
          allocation.orderDate,
          this.orderingService.todayAt(
            this.purchasesRepository.requireSiteOf(context.sites, allocation.siteId, 'itemIds').timezone || undefined,
          ),
        ),
      })),
      context.siteTaxContexts,
    );
    return new Map(
      fromOwnSites.flatMap(({ allocation }, index) => {
        const refusal = refusals[index];
        return refusal === null ? [] : [[allocation.id, refusal] as const];
      }),
    );
  }

  // Whether the caller may order for a purchasing group: the row has none, or the caller is limited to no groups or to it
  isCallerGroup(purchasingGroupId: string, context: PurchaseReleaseContext): boolean {
    if (!context.purchasingGroupIds) return true;
    return context.purchasingGroupIds.split(',').includes(purchasingGroupId);
  }

  // Releases what the candidates name: refused whole while any unit has a problem, then every allocation is checked
  // buyable, the drafts it joins planned and their rates required, and in one transaction the allocations are stamped
  // released and those that order first join their draft POs, site by site
  private async releaseCandidates(
    candidates: ReleaseCandidates[],
    exchangeRates: PurchaseExchangeRateDto[] | undefined,
    context: PurchaseReleaseContext,
    unit: ReleaseUnit,
  ): Promise<SuccessResponseDto> {
    const problems = new Map(candidates.flatMap((candidate) => [...candidate.problems.entries()]));
    if (problems.size > 0) {
      throw new ConflictException({
        label: unit === 'item' ? 'Items Need Attention' : 'Allocations Need Attention',
        detail: `${pluralize(unit === 'item' ? 'selected item' : 'selected allocation', problems.size, true)} cannot be released; fix or untick them and release again.`,
        errors: [...problems.entries()].map(([id, problem]) => ({
          field: `${UNIT_FIELD[unit]}.${id}`,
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
        await this.allocationsService.release(
          candidate.purchase,
          candidate.allocations.map((allocation) => allocation.id),
          context.userId,
        );
      }
      const joined: DraftOrderRef[] = [];
      for (const { ordered, ordering } of orderings) {
        joined.push(...(await this.orderingService.addAllocations(ordered, ordering)));
      }
      return joined;
    });
    const waiting = allocations.filter(
      (allocation) => allocation.purchaseWay !== null && receivedDirectly(allocation.purchaseWay),
    );
    const releasedCount =
      unit === 'item' ? _.sumBy(candidates, (candidate) => candidate.items.length) : allocations.length;
    const waitingCount =
      unit === 'item' ? _.uniq(waiting.map((allocation) => allocation.purchaseItemId)).length : waiting.length;
    const where =
      candidates.length === 1
        ? `"${candidates[0].purchase.purchaseNumber}"`
        : pluralize('purchase', candidates.length, true);
    this.logger.log(`purchases.${unit}s.release — ${where}, ${unit}s: ${releasedCount}, draft POs: ${drafts.length}`);
    const draftNumbers = _.uniq(drafts.map((draft) => (draft.isNew ? `${draft.poNumber} (new)` : draft.poNumber)));
    return {
      success: true,
      message: [
        `${pluralize(unit, releasedCount, true)} released on ${where}.`,
        draftNumbers.length > 0
          ? `On draft ${pluralize('purchase order', draftNumbers.length)} ${draftNumbers.join(', ')}.`
          : '',
        waitingCount > 0 ? `${pluralize(unit, waitingCount, true)} wait to be received directly.` : '',
      ]
        .filter(Boolean)
        .join(' '),
    };
  }

  // Takes released allocations off their draft POs and clears their release in one transaction, refused whole (with the
  // errors the caller found) while any is on a PO past its draft
  private async takeBack(
    purchase: PurchaseRow,
    allocations: OrderingAllocationRow[],
    unit: ReleaseUnit,
    errors: { field: string; message: string }[],
  ): Promise<{ deletedOrderNumbers: string[] }> {
    const unitOf = new Map(
      allocations.map((allocation) => [allocation.id, unit === 'item' ? allocation.purchaseItemId : allocation.id]),
    );
    const scheduleLines = (await this.scheduleLinesService.findForPurchase(purchase.id)).filter(
      (scheduleLine) =>
        scheduleLine.purchaseItemAllocationId !== null && unitOf.has(scheduleLine.purchaseItemAllocationId),
    );
    const isLive = (status: string) =>
      status !== PurchaseOrderStatusValues.CANCELLED && status !== PurchaseOrderStatusValues.REJECTED;
    const pastDraft = _.uniqBy(
      scheduleLines.filter(
        (scheduleLine) =>
          scheduleLine.poStatus !== PurchaseOrderStatusValues.DRAFT &&
          isLive(scheduleLine.poStatus) &&
          new Decimal(scheduleLine.primaryUomQty).gt(scheduleLine.cancelledPrimaryQty),
      ),
      (scheduleLine) => unitOf.get(scheduleLine.purchaseItemAllocationId ?? ''),
    ).map((scheduleLine) => ({
      field: `${UNIT_FIELD[unit]}.${unitOf.get(scheduleLine.purchaseItemAllocationId ?? '')}`,
      message: `On ${scheduleLine.poNumber} past its draft`,
    }));
    const refused = [...errors, ...pastDraft];
    if (refused.length > 0) {
      throw new ConflictException({
        label: unit === 'item' ? 'Items Need Attention' : 'Allocations Need Attention',
        detail: `${pluralize(unit === 'item' ? 'selected item' : 'selected allocation', refused.length, true)} cannot be unreleased; cancel what is ordered of them on the purchase order instead.`,
        errors: refused,
      });
    }
    const drafted = scheduleLines.filter((scheduleLine) => scheduleLine.poStatus === PurchaseOrderStatusValues.DRAFT);
    return this.database.runInTransaction(async () => {
      const removed = await this.orderingService.removeScheduleLines(drafted);
      await this.allocationsService.unrelease(
        purchase,
        allocations.map((allocation) => allocation.id),
      );
      return removed;
    });
  }

  // The sentence naming the draft POs a take-back left empty and deleted, or nothing
  private deletedDraftsMessage(deletedOrderNumbers: string[]): string {
    return deletedOrderNumbers.length > 0
      ? `Draft ${pluralize('purchase order', deletedOrderNumbers.length)} ${deletedOrderNumbers.join(', ')} left empty and deleted.`
      : '';
  }

  // A release's preview: the drafts its allocations join, the rates they need, what waits to be received directly and
  // what keeps each unit from going
  private async previewOf(
    { allocations, problems }: ReleaseCandidates,
    unit: ReleaseUnit,
    context: PurchaseReleaseContext,
  ): Promise<PurchaseReleasePreviewDto> {
    const orderings = this.orderingsOf(allocations, undefined, context);
    const plans = (
      await Promise.all(orderings.map(({ ordered, ordering }) => this.orderingService.planDrafts(ordered, ordering)))
    ).flat();
    const allocationsById = _.keyBy(allocations, 'id');
    const itemIdsOf = (allocationIds: string[]) =>
      _.uniq(allocationIds.map((allocationId) => allocationsById[allocationId].purchaseItemId));
    const ratesNeeded = plans
      .filter((plan) => plan.needsRate)
      .map((plan) => ({ currencyCode: plan.currencyCode, toCurrencyCode: plan.leCurrencyCode }));
    const waiting = allocations.filter(
      (allocation) => allocation.purchaseWay !== null && receivedDirectly(allocation.purchaseWay),
    );
    return {
      drafts: plans.map((plan) => ({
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
        allocationIds: plan.allocationIds,
      })),
      ratesNeeded: _.uniqBy(ratesNeeded, (rate) => `${rate.currencyCode}|${rate.toCurrencyCode}`),
      waitingItemIds: _.uniq(waiting.map((allocation) => allocation.purchaseItemId)),
      waitingAllocationIds: waiting.map((allocation) => allocation.id),
      blockers: [...problems.entries()].map(([id, problem]) => ({
        itemId: problem.itemId,
        allocationId: unit === 'allocation' ? id : null,
        problems: problem.messages,
        missingLegalEntities: problem.missingLegalEntities,
      })),
    };
  }

  // Loads an approved, open purchase still receiving, where items and allocations may be released
  private async purchaseForRelease(id: string): Promise<PurchaseRow> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    this.purchasesRepository.assertOpen(purchase, 'Cannot Release');
    this.purchasesRepository.assertApproved(purchase, 'Cannot Release');
    if (purchase.receivingClosedAt) {
      throw new ConflictException({
        label: 'Cannot Release',
        detail: `"${purchase.purchaseNumber}" is closed for receiving, so nothing more is released on it.`,
      });
    }
    return purchase;
  }

  // The named allocations of a purchase's items, refusing any it does not have
  private async allocationsOnPurchase(
    purchase: PurchaseRow,
    allocationIds: string[],
  ): Promise<OrderingAllocationRow[]> {
    const allocations = await this.allocationsService.findForOrdering({ purchaseId: purchase.id, allocationIds });
    if (allocations.length !== allocationIds.length) {
      throw new NotFoundException(`An allocation was not found on "${purchase.purchaseNumber}".`);
    }
    return allocations;
  }

  // The named items of a purchase, the allocations of theirs still to release, and what keeps each item from being
  // released: already released in full, not fully allocated, its own checks and every one of those allocations'
  private async findItemCandidates(
    dto: PurchaseItemIdsDto,
    context: PurchaseReleaseContext,
  ): Promise<ReleaseCandidates> {
    const purchase = await this.purchaseForRelease(dto.id);
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(purchase.id, dto.itemIds);
    const allocations = (
      await this.allocationsService.findForOrdering({ purchaseId: purchase.id, released: false })
    ).filter((allocation) => dto.itemIds.includes(allocation.purchaseItemId));
    const found = await this.findProblems(purchase, items, allocations, context);
    const allocationsOf = _.groupBy(allocations, 'purchaseItemId');
    const problems = new Map<string, ReleaseProblems>();
    for (const item of items) {
      const status =
        item.releasedAt !== null
          ? ['Already released']
          : new Decimal(item.allocatedPrimaryQty).lt(item.primaryQty)
            ? ['Not fully allocated']
            : [];
      const merged = this.mergedProblems(item.id, status, found, allocationsOf[item.id] ?? []);
      if (merged) problems.set(item.id, merged);
    }
    return { purchase, items, allocations, problems };
  }

  // The named allocations of a purchase, those still to release, and what keeps each from being released: already
  // released, its item's own checks and its own
  private async findAllocationCandidates(
    dto: PurchaseAllocationIdsDto,
    context: PurchaseReleaseContext,
  ): Promise<ReleaseCandidates> {
    const purchase = await this.purchaseForRelease(dto.id);
    const named = await this.allocationsOnPurchase(purchase, dto.allocationIds);
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(
      purchase.id,
      _.uniq(named.map((allocation) => allocation.purchaseItemId)),
    );
    const allocations = named.filter((allocation) => allocation.releasedAt === null);
    const found = await this.findProblems(purchase, items, allocations, context);
    const problems = new Map<string, ReleaseProblems>();
    for (const allocation of named) {
      const merged =
        allocation.releasedAt !== null
          ? { itemId: allocation.purchaseItemId, messages: ['Already released'], missingLegalEntities: [] }
          : this.mergedProblems(allocation.purchaseItemId, [], found, [allocation]);
      if (merged) problems.set(allocation.id, merged);
    }
    return { purchase, items, allocations, problems };
  }

  // An item's status messages, its own checks and the named allocations' problems as one, or undefined when none
  private mergedProblems(
    itemId: string,
    status: string[],
    found: FoundProblems,
    allocations: OrderingAllocationRow[],
  ): ReleaseProblems | undefined {
    const ofAllocations = allocations.flatMap((allocation) => {
      const problem = found.ofAllocation.get(allocation.id);
      return problem ? [problem] : [];
    });
    const messages = [
      ...status,
      ...(found.ofItem.get(itemId) ?? []),
      ...ofAllocations.flatMap((problem) => problem.messages),
    ];
    if (messages.length === 0) return undefined;
    return {
      itemId,
      messages,
      missingLegalEntities: ofAllocations.flatMap((problem) => problem.missingLegalEntities),
    };
  }

  // Works out what keeps items and allocations from being released, each item checked at its own site: the item's group,
  // its site's block and the quotations posted for it; each allocation its supplier's terms in force there, the site's
  // sourcing rules, that the supplier is enrolled in the site's legal entity, which bills what it orders (a stock transfer
  // from one of our sites needs no enrollment there but the supplying site must still carry the item unblocked), and its
  // price, which for one of our sites that invoices comes from the selling company's catalog
  private async findProblems(
    purchase: PurchaseRow,
    items: PurchaseItemRow[],
    allocations: OrderingAllocationRow[],
    context: PurchaseReleaseContext,
  ): Promise<FoundProblems> {
    const siteIds = _.uniq(items.map((item) => item.siteId));
    const supplierSites = _.uniqBy(allocations, (allocation) => `${allocation.supplierId}|${allocation.siteId}`);
    const termsKey = (supplierId: string, siteId: string) => `${supplierId}|${siteId}`;
    const supplyingSites = _.uniq(
      allocations.flatMap((allocation) => (allocation.supplyingSiteId === null ? [] : [allocation.supplyingSiteId])),
    );
    const [terms, itemTerms, blocked, unsourced, quoting, supplied] = await Promise.all([
      Promise.all(
        supplierSites.map((allocation) =>
          this.supplierTermsService.findPurchasingSnapshot(allocation.supplierId, allocation.siteId, {
            purchasingOrganizationId: purchase.purchasingOrganizationId,
            legalEntityId: context.sites.find((site) => site.siteId === allocation.siteId)?.legalEntityId,
          }),
        ),
      ),
      Promise.all(
        supplierSites.map(({ supplierId, siteId }) =>
          this.supplierItemsService.findTermsAtSite(
            supplierId,
            { siteId, purchasingOrgId: purchase.purchasingOrganizationId },
            allocations.filter((allocation) => allocation.supplierId === supplierId && allocation.siteId === siteId),
          ),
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
                onDate: allocation.orderDate,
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
    const itemTermsOf = new Map(
      supplierSites.map((allocation, index) => [termsKey(allocation.supplierId, allocation.siteId), itemTerms[index]]),
    );
    const unsourcedOf = new Map(
      supplierSites.map((allocation, index) => [termsKey(allocation.supplierId, allocation.siteId), unsourced[index]]),
    );
    const blockedAtSite = new Set(
      siteIds.flatMap((siteId, index) => blocked[index].map((inventoryItemId) => `${siteId}|${inventoryItemId}`)),
    );
    // Read after the rest: it works as the selling company's sales organization, on the same connection
    const saleRefusals = await this.findSaleRefusals(allocations, context);
    const quotingOf = new Map(quoting.flatMap((counts) => [...counts.entries()]));

    const ofItem = new Map<string, string[]>();
    const addToItem = (itemId: string, message: string) => ofItem.set(itemId, [...(ofItem.get(itemId) ?? []), message]);
    for (const item of items) {
      if (!this.isCallerGroup(item.purchasingGroupId, context)) {
        addToItem(item.id, 'Its purchasing group is not one of yours');
      }
      if (blockedAtSite.has(`${item.siteId}|${item.inventoryItemId}`))
        addToItem(item.id, 'Purchasing blocked at its site');
      if (purchase.quotationsRequired && (quotingOf.get(item.id) ?? 0) < purchase.minQuotations) {
        addToItem(item.id, `Fewer than ${pluralize('posted quotation', purchase.minQuotations, true)}`);
      }
    }

    const ofAllocation = new Map<string, ReleaseProblems>();
    const itemsById = _.keyBy(items, 'id');
    for (const allocation of allocations) {
      const item = itemsById[allocation.purchaseItemId];
      const problem: ReleaseProblems = { itemId: item.id, messages: [], missingLegalEntities: [] };
      const supplierTerms = termsOf.get(termsKey(allocation.supplierId, item.siteId));
      if (allocation.supplyingSiteId !== null) {
        const status = suppliedAt.get(`${allocation.supplyingSiteId}|${item.inventoryItemId}`);
        if (!status) problem.messages.push(`${allocation.supplierName} no longer carries it`);
        else if (status === SiteItemStatusValues.BLOCKED)
          problem.messages.push(`Blocked at ${allocation.supplierName}`);
      }
      if (
        supplierTerms?.legalEntityId &&
        !supplierTerms.hasLegalEntityRecord &&
        !supplierTerms.purchaseWay.fromOwnSite
      ) {
        problem.messages.push(`${allocation.supplierName} is not enrolled in the legal entity of its site`);
        problem.missingLegalEntities.push({
          supplierId: allocation.supplierId,
          supplierName: allocation.supplierName,
          legalEntityId: supplierTerms.legalEntityId,
        });
      }
      const supplierProblem = this.supplierTermsService.purchasableProblemOf(
        supplierTerms && { ...supplierTerms, hasLegalEntityRecord: true },
      );
      if (supplierProblem) problem.messages.push(`${allocation.supplierName}: ${supplierProblem}`);
      if (unsourcedOf.get(termsKey(allocation.supplierId, item.siteId))?.has(item.inventoryItemId)) {
        problem.messages.push(`Not one of ${allocation.supplierName}'s items`);
      }
      if (supplierTerms && allocation.unitPrice === null && !allowsUnpriced(supplierTerms.purchaseWay)) {
        problem.messages.push(`Unpriced for ${allocation.supplierName}`);
      }
      const orderMultiple = itemTermsOf
        .get(termsKey(allocation.supplierId, item.siteId))
        ?.get(SupplierItemsDomainService.termsKey(allocation))?.orderMultiple;
      if (orderMultiple && !isWholeMultiple(allocation.uomQty, orderMultiple)) {
        const next = roundUpToMultiple(allocation.uomQty, orderMultiple);
        problem.messages.push(
          `${allocation.supplierName} sells it in multiples of ${orderMultiple} ${allocation.uomSymbol}: allocate ${next} ${allocation.uomSymbol} instead of ${allocation.uomQty}`,
        );
      }
      const refusal = saleRefusals.get(allocation.id);
      if (refusal) problem.messages.push(`${allocation.supplierName}: ${refusal}`);
      if (problem.messages.length > 0) ofAllocation.set(allocation.id, problem);
    }
    return { ofItem, ofAllocation };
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
            onDate: allocation.orderDate,
          })),
          'itemIds',
        );
      }
    }
  }

  // The day an item's quotations count on: its default order date, else today at its site
  private orderDayOf(item: PurchaseItemRow, context: PurchaseReleaseContext): string {
    return this.allocationsService.orderDayOf(
      item.defaultOrderDate,
      this.orderingService.todayAt(
        this.purchasesRepository.requireSiteOf(context.sites, item.siteId, 'itemIds').timezone || undefined,
      ),
    );
  }

  // Groups the allocations that order first by their item's site, each with where it orders: the site's legal entity,
  // its currency and timezone, and the rates given into that currency
  private orderingsOf(
    allocations: OrderingAllocationRow[],
    exchangeRates: PurchaseExchangeRateDto[] | undefined,
    context: PurchaseReleaseContext,
  ): SiteOrdering[] {
    const ordered = allocations.filter((allocation) => this.orderingService.ordersFirst(allocation.purchaseWay));
    return Object.entries(_.groupBy(ordered, 'siteId')).map(([siteId, ofSite]) => {
      const site = this.purchasesRepository.requireSiteOf(context.sites, siteId, 'itemIds');
      return {
        ordered: ofSite,
        ordering: {
          siteId,
          legalEntityId: site.legalEntityId,
          leCurrencyCode: site.currencyCode,
          siteTimezone: site.timezone || undefined,
          siteTaxContexts: context.siteTaxContexts,
          exchangeRates: this.orderingService.ratesInto(exchangeRates, site.currencyCode),
        },
      };
    });
  }
}
