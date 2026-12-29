import { InventoryItemSitesDomainRepository } from '@domain/inventory-item-sites/repositories/inventory-item-sites.repository';
import type { CreatePurchaseAllocationsFromQuotationDto } from '@domain/purchase-item-allocations/dto/request/create-purchase-allocations-from-quotation.dto';
import type { UpdatePurchaseAllocationDto } from '@domain/purchase-item-allocations/dto/request/update-purchase-allocation.dto';
import type { PurchaseAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import { PurchaseItemAllocationsDomainRepository } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import {
  type AllocationContext,
  type AllocationNeed,
  type AllocationPricing,
  type AllocationQuantity,
  type ListPrice,
  type ListPriceSource,
  type OrderDateMove,
  type PreferredAllocation,
  PurchaseItemAllocationsDomainService,
} from '@domain/purchase-item-allocations/services/purchase-item-allocations.service';
import type {
  ItemOrderBySchedule,
  OrderBySchedule,
} from '@domain/purchase-items/dto/entity/purchase-item-table-row.dto';
import type { PurchaseItemRow } from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainRepository } from '@domain/purchase-items/repositories/purchase-items.repository';
import { PurchaseItemsDomainService } from '@domain/purchase-items/services/purchase-items.service';
import type { PurchaseRow } from '@domain/purchases/repositories/purchases.repository';
import { PurchasesDomainRepository } from '@domain/purchases/repositories/purchases.repository';
import type { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { contentUnitPriceAt, unitPriceAt } from '@domain/supplier-item-prices/services/price-scales';
import type { OrderLinePrice } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import { SupplierItemPricesDomainService } from '@domain/supplier-item-prices/services/supplier-item-prices.service';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import type { PurchaseQuotationItemTermsDto } from '@domain/supplier-quotations/dto/entity/purchase-quotation-item-terms.dto';
import { SupplierQuotationsDomainService } from '@domain/supplier-quotations/services/supplier-quotations.service';
import { SupplierTermsDomainService } from '@domain/supplier-terms/services/supplier-terms.service';
import type { InternalSupplier } from '@domain/suppliers/repositories/suppliers.repository';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import {
  allowsUnpriced,
  LinePriceSourceValues,
  NO_CONTENT_PRICE,
  type PurchaseItem,
  type PurchaseItemAllocation,
  type Supplier,
} from '@/db/schema';
import type { InternalSupplyPriceDto } from '@/modules/site/internal-supply/dto/entity/internal-supply-price.dto';
import {
  type BuyingWorkspace,
  InternalSupplyService,
} from '@/modules/site/internal-supply/services/internal-supply.service';
import { PurchaseOrderingService } from '@/modules/site/purchase-ordering/services/purchase-ordering.service';
import { PurchasingRulesService } from '@/modules/site/purchasing-rules/services/purchasing-rules.service';
import type { AllocationOrderMultipleDto } from '../dto/entity/allocation-order-multiple.dto';
import { PurchaseItemAllocationRowDto } from '../dto/entity/purchase-item-allocation-row.dto';
import type { AllocatePurchaseItemDto } from '../dto/request/allocate-purchase-item.dto';
import type { AllocateToPreferredDto } from '../dto/request/allocate-to-preferred.dto';

interface QuotedAllocationLine {
  term: PurchaseQuotationItemTermsDto & { purchaseItemId: string };
  item: PurchaseItemRow;
  supplier: Supplier;
  quantity: AllocationQuantity;
}

export interface DefaultOrderDateChange {
  item: PurchaseItem;
  defaultOrderDate: string | null;
}

// What pricing an allocation to one of our sites needs: the sites' tax contexts and the workspace asking
export interface SupplyPriceScope {
  siteTaxContexts: SiteTaxContextDto[];
  workspace: BuyingWorkspace;
}

type OrderedUnit = { supplierId: string; siteId: string; inventoryItemId: string; uomId: string };

type QuantifiedNeed = AllocationNeed & { unitSize: Decimal };

type DatedItem = Pick<PurchaseItem, 'siteId' | 'defaultOrderDate'>;

export type OrderByItem = Pick<PurchaseItem, 'id' | 'siteId' | 'inventoryItemId' | 'neededBy' | 'defaultOrderDate'> & {
  released: boolean;
};

export type OrderByAllocation = Pick<PurchaseItemAllocation, 'id' | 'supplierId' | 'uomId' | 'orderDate'> & {
  inventoryItemId: string;
  released: boolean;
};

@Injectable()
export class PurchasesAllocationsService {
  private readonly logger = new Logger(PurchasesAllocationsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly purchasesRepository: PurchasesDomainRepository,
    private readonly purchaseItemsRepository: PurchaseItemsDomainRepository,
    private readonly allocationsService: PurchaseItemAllocationsDomainService,
    private readonly allocationsRepository: PurchaseItemAllocationsDomainRepository,
    private readonly suppliersService: SuppliersDomainService,
    private readonly supplierTermsService: SupplierTermsDomainService,
    private readonly purchasingRulesService: PurchasingRulesService,
    private readonly supplierQuotationsService: SupplierQuotationsDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
    private readonly inventoryItemSitesRepository: InventoryItemSitesDomainRepository,
    private readonly itemsService: PurchaseItemsDomainService,
    private readonly supplierItemsService: SupplierItemsDomainService,
    private readonly supplierItemPricesService: SupplierItemPricesDomainService,
    private readonly orderingService: PurchaseOrderingService,
    private readonly internalSupplyService: InternalSupplyService,
  ) {}

  // Allocates part of an unreleased purchase item to a supplier orderable and supplying it at the item's site, no more
  // than the item still needs save rounding up to a whole unit, on the order date sent (not after today at the site)
  // or else the item's default order date; without an entered price it takes the supplier's list price on the
  // allocation's order day. Not on a purchase that requires quotations, nor for an item its site has blocked buying,
  // nor to one of our own sites that would invoice it but whose catalog does not sell it
  async create(dto: AllocatePurchaseItemDto, sites: NatsSiteContext[]): Promise<CreateResponseDto<{ id: string }>> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.allocationsRepository.assertEnteredAllowed(purchase);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, dto.purchaseItemId);
    this.itemsService.assertCallersGroup([item]);
    await this.inventoryItemSitesRepository.canPurchaseAtSite([item.inventoryItemId], 'purchaseItemId', item.siteId);
    this.orderingService.assertOrderDateNotAhead(
      dto.orderDate,
      this.siteTimezoneOf(sites, item.siteId, 'purchaseItemId'),
      'orderDate',
    );
    const orderDate = dto.orderDate ?? item.defaultOrderDate;
    const orderDay = this.orderDayAt({ ...item, defaultOrderDate: orderDate }, sites, 'purchaseItemId');
    const supplier = await this.suppliersService.findByIdOrThrow(dto.supplierId);
    await this.assertInternalSupplies(
      supplier,
      item,
      { uomId: dto.uomId, priced: dto.unitPrice !== undefined || dto.schemeBuyQty !== undefined },
      sites,
      'supplierId',
    );
    await this.assertOnSale(supplier, item, dto.siteTaxContexts);
    await this.purchasingRulesService.assertSourced(
      supplier.id,
      item.siteId,
      [{ inventoryItemId: item.inventoryItemId, uomId: dto.uomId, onDate: orderDay }],
      'supplierId',
    );
    const need = await this.needOf(purchase, item, supplier.id, dto.uomId);
    await this.uomConversionsService.assertQuantitiesFit([
      { uomId: dto.uomId, quantity: dto.schemeBuyQty, field: 'schemeBuyQty' },
      { uomId: dto.uomId, quantity: dto.schemeFreeQty, field: 'schemeFreeQty' },
    ]);
    const quantity = this.quantityIn(need, dto.primaryQty);
    const [{ context, currencyCode }, listPrice] = await Promise.all([
      this.contextOf(purchase, item, supplier, sites),
      dto.unitPrice === undefined
        ? this.listPriceOn(purchase, item, supplier.id, dto.uomId, orderDay, quantity.uomQty)
        : Promise.resolve(null),
    ]);

    const priced = await this.uomConversionsService.priceAtUsualContent(item.inventoryItemId, dto.uomId, dto);
    const allocation = await this.allocationsService.create(context, priced, quantity, need, {
      defaultCurrencyCode: currencyCode,
      orderDate,
      listPrice,
    });
    this.logger.log(
      `purchases.allocations.create — ${purchase.purchaseNumber}, item: ${item.id}, supplier: ${supplier.id}`,
    );
    return {
      success: true,
      message: `"${item.inventoryItemName}" allocated on "${purchase.purchaseNumber}".`,
      data: { id: allocation.id },
    };
  }

  // Allocates purchase items from posted quotation lines valid on each item's order day (its default order date, else its
  // needed-by date, else today at its site), the named lines or every line of the named quotation, each line counting
  // only where it is posted for its purchase item's site, the allocations taking the item's default order date: each
  // line's purchase item gets
  // the line's unit, price and scheme for what is still to allocate of it, rounded up to whole units of the line, lines
  // for the same item sharing what it still needs; items already fully allocated or released, those their site has
  // blocked buying and those its sourcing rules don't allow from the supplier are skipped, refused when that leaves none
  async createFromQuotation(
    dto: CreatePurchaseAllocationsFromQuotationDto,
    sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const lineIds = dto.supplierQuotationId
      ? await this.supplierQuotationsService.findLineIdsForPurchase(purchase.id, dto.supplierQuotationId)
      : (dto.supplierQuotationItemIds ?? []);
    const dayOfItem = new Map(
      (await this.purchaseItemsRepository.findByPurchaseId(purchase.id)).map((item) => [
        item.id,
        this.orderDayAt(item, sites, 'supplierQuotationItemIds'),
      ]),
    );
    const posted = await Promise.all(
      _.uniq([...dayOfItem.values()]).map(async (day) =>
        (await this.supplierQuotationsService.findPostedItemsForPurchase(purchase.id, lineIds, day)).filter(
          (term) => term.purchaseItemId !== null && dayOfItem.get(term.purchaseItemId) === day,
        ),
      ),
    );
    const terms = this.allocationsService.requireQuotedItems(lineIds, posted.flat());
    const [items, factors] = await Promise.all([
      this.purchaseItemsRepository.findManyOnPurchaseOrThrow(
        purchase.id,
        terms.map((term) => term.purchaseItemId),
      ),
      this.uomConversionsService.resolveFactors(
        terms.map((term) => ({ inventoryItemId: term.inventoryItemId, uomId: term.uomId })),
      ),
    ]);
    this.itemsService.assertCallersGroup(items);
    const itemsById = _.keyBy(items, 'id');
    const termsBySite = _.groupBy(terms, (term) => itemsById[term.purchaseItemId].siteId);
    const blockedPurchaseItemIds = new Set(
      (
        await Promise.all(
          Object.entries(termsBySite).map(async ([siteId, ofSite]) => {
            const blocked = new Set(
              await this.inventoryItemSitesRepository.findBlockedItemIds(
                ofSite.map((term) => term.inventoryItemId),
                siteId,
              ),
            );
            return ofSite.filter((term) => blocked.has(term.inventoryItemId)).map((term) => term.purchaseItemId);
          }),
        )
      ).flat(),
    );
    const suppliers = await Promise.all(
      _.uniq(terms.map((term) => term.supplierId)).map((supplierId) =>
        this.suppliersService.findByIdOrThrow(supplierId),
      ),
    );
    const disallowedLineIds = await this.findDisallowedLineIds(termsBySite, dayOfItem);
    const allowedTerms = terms.filter((term) => !disallowedLineIds.has(term.id));
    const disallowedNames = _.uniq(
      terms
        .filter((term) => disallowedLineIds.has(term.id))
        .map((term) => itemsById[term.purchaseItemId].inventoryItemName),
    ).join(', ');
    if (allowedTerms.length === 0) {
      throw new BadRequestException({
        label: 'Not Allowed at This Site',
        detail: `The site's sourcing rules don't allow buying ${disallowedNames} from this supplier. Pick another quotation, or change the rule.`,
        errors: [{ field: 'supplierQuotationItemIds', message: 'Not allowed by the sourcing rules' }],
      });
    }
    const suppliersById = _.keyBy(suppliers, 'id');
    const multiples = await this.orderMultiplesOf(
      purchase,
      terms.map((term) => ({ ...term, siteId: itemsById[term.purchaseItemId].siteId })),
    );
    const allocatedByItemId = new Map(items.map((item) => [item.id, new Decimal(item.allocatedPrimaryQty)]));
    let fullyAllocatedCount = 0;
    const lines = allowedTerms.flatMap((term): QuotedAllocationLine[] => {
      if (blockedPurchaseItemIds.has(term.purchaseItemId)) return [];
      const item = itemsById[term.purchaseItemId];
      if (item.releasedAt !== null) return [];
      const allocated = allocatedByItemId.get(item.id) ?? new Decimal(0);
      const toAllocate = new Decimal(item.primaryQty).minus(allocated);
      if (toAllocate.lte(0)) {
        fullyAllocatedCount += 1;
        return [];
      }
      const factor = factors.get(term.inventoryItemId, term.uomId);
      if (!factor) {
        throw new BadRequestException({
          label: 'Unit Not Convertible',
          detail: `"${item.inventoryItemName}" has no conversion from the quoted unit to its primary unit.`,
        });
      }
      const primaryPerUnit = factor.toDecimalPlaces(3, Decimal.ROUND_HALF_UP).toNumber();
      const quantity = this.allocationsService.quotedQuantity(
        toAllocate.toNumber(),
        primaryPerUnit,
        term,
        multiples.of({ ...term, siteId: item.siteId }),
      );
      allocatedByItemId.set(
        item.id,
        allocated.plus(
          this.allocationsService.coveredPrimaryQty(quantity, {
            schemeBuyQty: term.schemeBuyQty,
            schemeFreeQty: term.schemeFreeQty,
            hasScheme: term.schemeBuyQty !== null && term.schemeFreeQty !== null,
          }),
        ),
      );
      return [{ term, item, supplier: suppliersById[term.supplierId], quantity }];
    });
    if (lines.length === 0) {
      throw new BadRequestException({
        label: 'Nothing to Allocate',
        detail: 'Every item these quotation lines quote is already fully allocated, or the site has blocked buying it.',
      });
    }

    const contexts = await Promise.all(
      lines.map(({ item, supplier }) => this.contextOf(purchase, item, supplier, sites)),
    );
    await this.database.runInTransaction(() =>
      this.allocationsService.createFromQuotation(
        lines.map(({ term, item, quantity }, index) => ({
          context: contexts[index].context,
          // The quoted price of the quantity break this much reaches
          terms: {
            ...term,
            unitPrice: unitPriceAt(term, quantity.uomQty),
            contentUnitPrice: contentUnitPriceAt(term, quantity.uomQty),
          },
          quantity,
          orderDate: item.defaultOrderDate,
        })),
      ),
    );
    this.logger.log(`purchases.allocations.createFromQuotation — ${purchase.purchaseNumber}, lines: ${lines.length}`);
    return {
      success: true,
      message: `${pluralize('quotation line', lines.length, true)} allocated on "${purchase.purchaseNumber}".${
        blockedPurchaseItemIds.size > 0
          ? ` ${pluralize('item', blockedPurchaseItemIds.size, true)} skipped: purchasing blocked.`
          : ''
      }${fullyAllocatedCount > 0 ? ` ${pluralize('line', fullyAllocatedCount, true)} skipped: already fully allocated.` : ''}${
        disallowedNames ? ` Skipped ${disallowedNames}: not allowed by the site's sourcing rules.` : ''
      }`,
    };
  }

  // Allocates what each picked item still needs to its site's preferred supplier on the item's order day (its default
  // order date, else its needed-by date, else today at its site), at the price in force there that day, the allocations
  // taking the item's default order date
  async createFromPreferred(dto: AllocateToPreferredDto, sites: NatsSiteContext[]): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    this.allocationsRepository.assertEnteredAllowed(purchase);
    const items = await this.purchaseItemsRepository.findManyOnPurchaseOrThrow(
      purchase.id,
      _.uniq(dto.purchaseItemIds),
    );
    this.itemsService.assertCallersGroup(items);
    const dayOf = new Map(items.map((item) => [item.id, this.orderDayAt(item, sites, 'purchaseItemIds')]));

    // Pairs each open item its site lets be bought with its preferred rule on its order day
    const open = items.filter(
      (item) => item.releasedAt === null && new Decimal(item.primaryQty).gt(item.allocatedPrimaryQty),
    );
    const sourced = await Promise.all(
      Object.entries(_.groupBy(open, 'siteId')).map(async ([siteId, ofSite]) => {
        const [blockedIds, preferred] = await Promise.all([
          this.inventoryItemSitesRepository.findBlockedItemIds(_.map(ofSite, 'inventoryItemId'), siteId),
          this.supplierItemsService.findPreferredAtSite(
            siteId,
            this.purchasesRepository.requireSiteOf(sites, siteId, 'purchaseItemIds').legalEntityId,
            ofSite.map((item) => ({ inventoryItemId: item.inventoryItemId, onDate: dayOf.get(item.id) })),
          ),
        ]);
        return ofSite
          .filter((item) => !blockedIds.includes(item.inventoryItemId))
          .flatMap((item) => {
            const rule = preferred.get(item.inventoryItemId);
            return rule ? [{ item, rule }] : [];
          });
      }),
    );
    const candidates = sourced.flat();

    // Reads what each candidate needs: its supplier's terms at the site, its unit's size and its price
    const supplierSites = _.uniqBy(candidates, ({ item, rule }) => `${rule.supplierId}|${item.siteId}`);
    const [allocated, factors, terms, prices, internals, multiples] = await Promise.all([
      this.allocationsRepository.findForItemsAndSuppliers(
        candidates.map(({ item }) => item.id),
        candidates.map(({ rule }) => rule.supplierId),
      ),
      this.uomConversionsService.resolveFactors(
        candidates.map(({ rule }) => ({ inventoryItemId: rule.inventoryItemId, uomId: rule.uomId })),
      ),
      Promise.all(
        supplierSites.map(({ item, rule }) =>
          this.supplierTermsService.findPurchasingSnapshot(rule.supplierId, item.siteId, {
            purchasingOrganizationId: purchase.purchasingOrganizationId,
            legalEntityId: this.purchasesRepository.requireSiteOf(sites, item.siteId, 'purchaseItemIds').legalEntityId,
          }),
        ),
      ),
      Promise.all(
        candidates.map(({ item, rule }) =>
          rule.supplierItemId === null
            ? null
            : this.supplierItemPricesService.resolvePriceForOrderLine(
                rule.supplierItemId,
                { siteId: item.siteId, purchasingOrgId: purchase.purchasingOrganizationId },
                this.orderDayAt(item, sites, 'purchaseItemIds'),
              ),
        ),
      ),
      this.internalSuppliersOf(_.uniq(candidates.map(({ rule }) => rule.supplierId))),
      this.orderMultiplesOf(
        purchase,
        candidates.map(({ item, rule }) => ({ ...rule, siteId: item.siteId })),
      ),
    ]);
    // What our own sites among the preferred suppliers have no catalog selling
    const fromOwnSites = candidates.flatMap(({ item, rule }) => {
      const internal = internals.get(rule.supplierId);
      return internal && internal.siteId !== item.siteId ? [{ item, internal }] : [];
    });
    const refusals = await this.internalSupplyService.findSaleRefusals(
      fromOwnSites.map(({ item, internal }) => ({
        receivingSiteId: item.siteId,
        supplyingSiteId: internal.siteId,
        inventoryItemId: item.inventoryItemId,
      })),
      dto.siteTaxContexts,
    );
    const notSold = new Set(
      fromOwnSites.flatMap(({ item, internal }, index) =>
        refusals[index] === null ? [] : [`${item.id}:${internal.id}`],
      ),
    );
    const taken = new Set(allocated.map((allocation) => `${allocation.purchaseItemId}:${allocation.supplierId}`));
    const termsOf = new Map(
      supplierSites.map(({ item, rule }, index) => [`${rule.supplierId}|${item.siteId}`, terms[index]]),
    );

    const lines = candidates.flatMap(({ item, rule }, index): PreferredAllocation[] => {
      const supplierTerms = termsOf.get(`${rule.supplierId}|${item.siteId}`);
      const factor = factors.get(rule.inventoryItemId, rule.uomId);
      const price = prices[index];
      if (taken.has(`${item.id}:${rule.supplierId}`) || !supplierTerms || !factor) return [];
      const internal = internals.get(rule.supplierId);
      const itemLegalEntityId = this.purchasesRepository.requireSiteOf(
        sites,
        item.siteId,
        'purchaseItemIds',
      ).legalEntityId;
      if (internal && (internal.siteId === item.siteId || internal.legalEntityId !== itemLegalEntityId)) return [];
      if (notSold.has(`${item.id}:${rule.supplierId}`)) return [];
      if (this.supplierTermsService.purchasableProblemOf(supplierTerms) !== null) return [];
      if (!price && !allowsUnpriced(supplierTerms.purchaseWay)) return [];
      const scheme = { schemeBuyQty: price?.schemeBuyQty ?? null, schemeFreeQty: price?.schemeFreeQty ?? null };
      const quantity = this.allocationsService.quotedQuantity(
        new Decimal(item.primaryQty).minus(item.allocatedPrimaryQty).toNumber(),
        factor.toDecimalPlaces(3, Decimal.ROUND_HALF_UP).toNumber(),
        scheme,
        multiples.of({ ...rule, siteId: item.siteId }),
      );
      return [
        {
          context: {
            purchase,
            item,
            supplierId: rule.supplierId,
            allowsUnpriced: allowsUnpriced(supplierTerms.purchaseWay),
            supplierCurrencies: supplierTerms.currencyCodes,
          },
          uomId: rule.uomId,
          quantity,
          currencyCode: price?.currencyCode ?? supplierTerms.currencyCode,
          unitPrice: price ? unitPriceAt(price, quantity.uomQty) : null,
          contentUomId: price ? price.contentUomId : null,
          contentUnitPrice: price ? contentUnitPriceAt(price, quantity.uomQty) : null,
          priceSource: price ? PurchasesAllocationsService.sourceOf(price) : null,
          ...scheme,
          orderDate: item.defaultOrderDate,
        },
      ];
    });
    if (lines.length === 0) {
      throw new BadRequestException({
        label: 'Nothing to Allocate',
        detail: 'None of these items has a preferred supplier to allocate it to.',
      });
    }

    await this.database.runInTransaction(() => this.allocationsService.createFromPreferred(lines));
    const allocatedItems = pluralize('item', lines.length, true);
    const skipped = items.length - lines.length;
    this.logger.log(`purchases.allocations.createFromPreferred — ${purchase.purchaseNumber}, items: ${lines.length}`);
    return {
      success: true,
      message: skipped ? `${allocatedItems} allocated, ${skipped} skipped.` : `${allocatedItems} allocated.`,
    };
  }

  // Changes an allocation's unit, quantity, price, scheme or order date (not after today at the site) while its item is
  // not released, raising its quantity no further than the item still needs save rounding up to a whole unit; a new unit
  // or order date must be one the site's sourcing rules allow, and for an item its site has blocked buying only without
  // raising its quantity. A new order date prices an allocation priced from the supplier's list again on its new day,
  // unless a price is entered
  async update(dto: UpdatePurchaseAllocationDto, sites: NatsSiteContext[]): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(dto.id);
    const allocation = await this.allocationsRepository.findOnPurchaseOrThrow(purchase.id, dto.allocationId);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, allocation.purchaseItemId);
    this.itemsService.assertCallersGroup([item]);
    this.orderingService.assertOrderDateNotAhead(
      dto.orderDate,
      this.siteTimezoneOf(sites, item.siteId, 'purchaseItemId'),
      'orderDate',
    );
    const orderDate = dto.orderDate === undefined ? allocation.orderDate : dto.orderDate;
    const isDateChange = orderDate !== allocation.orderDate;
    const orderDay = this.orderDayAt({ ...item, defaultOrderDate: orderDate }, sites, 'purchaseItemId');
    const supplier = await this.suppliersService.findByIdOrThrow(allocation.supplierId);
    const uomId = dto.uomId ?? allocation.uomId;
    await this.assertInternalSupplies(
      supplier,
      item,
      {
        uomId: uomId !== allocation.uomId ? uomId : undefined,
        priced:
          (dto.unitPrice !== undefined && dto.unitPrice !== null) ||
          (dto.schemeBuyQty !== undefined && dto.schemeBuyQty !== null),
      },
      sites,
      'uomId',
    );
    if (uomId !== allocation.uomId || isDateChange) {
      await this.purchasingRulesService.assertSourced(
        supplier.id,
        item.siteId,
        [{ inventoryItemId: item.inventoryItemId, uomId, onDate: orderDay }],
        uomId !== allocation.uomId ? 'uomId' : 'orderDate',
      );
    }
    const need = await this.needOf(purchase, item, supplier.id, uomId);
    await this.uomConversionsService.assertQuantitiesFit([
      { uomId, quantity: dto.schemeBuyQty, field: 'schemeBuyQty' },
      { uomId, quantity: dto.schemeFreeQty, field: 'schemeFreeQty' },
    ]);
    const quantity = this.quantityIn(need, dto.primaryQty ?? allocation.primaryUomQty);
    if (new Decimal(quantity.primaryUomQty).gt(allocation.primaryUomQty)) {
      await this.inventoryItemSitesRepository.canPurchaseAtSite([item.inventoryItemId], 'primaryQty', item.siteId);
    }

    // A list-priced allocation follows the list: on another day, or at another quantity, which may reach another of the
    // price's quantity breaks
    const isQuantityChange = quantity.uomQty !== allocation.uomQty;
    const repriced =
      (isDateChange || isQuantityChange) &&
      dto.unitPrice === undefined &&
      this.allocationsService.isListPriced(allocation)
        ? this.pricingOf(
            await this.listPriceOn(purchase, item, supplier.id, uomId, orderDay, quantity.uomQty),
            allocation.currencyCode,
          )
        : null;

    await this.allocationsService.update(
      (await this.contextOf(purchase, item, supplier, sites)).context,
      allocation,
      await this.uomConversionsService.priceAtUsualContent(item.inventoryItemId, uomId, dto),
      quantity,
      need,
      repriced,
    );
    return {
      success: true,
      message: `Allocation of "${item.inventoryItemName}" updated on "${purchase.purchaseNumber}".`,
    };
  }

  // Moves each changed item's unreleased allocations that kept its old default order date to its new one, re-pricing
  // those priced from the supplier's list on their new order day, in the caller's transaction (the items locked);
  // allocations with their own date and released allocations stay as they are. Returns how many moved
  async followDefaultOrderDate(
    purchase: PurchaseRow,
    changes: DefaultOrderDateChange[],
    sites: NatsSiteContext[],
  ): Promise<number> {
    const changing = changes.filter(({ item, defaultOrderDate }) => item.defaultOrderDate !== defaultOrderDate);
    const allocationsOf = _.groupBy(
      await this.allocationsRepository.findByItemIds(changing.map(({ item }) => item.id)),
      'purchaseItemId',
    );
    const moves = await Promise.all(
      changing.flatMap(({ item, defaultOrderDate }) => {
        const orderDay = this.orderDayAt({ ...item, defaultOrderDate }, sites, 'defaultOrderDate');
        return (allocationsOf[item.id] ?? [])
          .filter((allocation) => allocation.releasedAt === null && allocation.orderDate === item.defaultOrderDate)
          .map(
            async (allocation): Promise<OrderDateMove> => ({
              allocation,
              orderDate: defaultOrderDate,
              repriced: this.allocationsService.isListPriced(allocation)
                ? this.pricingOf(
                    await this.listPriceOn(
                      purchase,
                      item,
                      allocation.supplierId,
                      allocation.uomId,
                      orderDay,
                      allocation.uomQty,
                    ),
                    allocation.currencyCode,
                  )
                : null,
            }),
          );
      }),
    );
    await this.allocationsService.followOrderDate(moves);
    return moves.length;
  }

  // Returns one page of a purchase item's allocations, each with its supplier, where it stands, whether it may still
  // change and what one of our sites asks for it
  async findForItemTable(
    id: string,
    itemId: string,
    state: TableState,
    sites: NatsSiteContext[],
    supply: SupplyPriceScope,
  ): Promise<{ result: PurchaseItemAllocationRowDto[]; count: number }> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const [page, ratios, item] = await Promise.all([
      this.allocationsService.findForItemTable(purchase.id, itemId, state),
      this.purchaseItemsRepository.findDisplayUnitRatiosOrThrow(purchase.id, itemId),
      this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, itemId),
    ]);
    const schedules = await this.findAllocationOrderBys(
      purchase,
      item,
      page.result.map((row) => ({ ...row, released: row.releasedAt !== null })),
      sites,
    );
    const supplyPrices = await this.findSupplyPrices(page.result, [item], sites, supply);
    return {
      result: page.result.map((row, index) =>
        PurchaseItemAllocationRowDto.fromRow(
          row,
          schedules[index],
          this.allocationsService.isEditable(purchase, row),
          supplyPrices[index],
          this.uomConversionsService.toDisplayUomQuantities(
            {
              primaryUomQty: row.primaryUomQty,
              orderedPrimaryQty: Number(row.progress.ordered),
              receivedPrimaryQty: Number(row.progress.received),
              invoicedPrimaryQty: Number(row.progress.invoiced),
            },
            ratios,
          ),
        ),
      ),
      count: page.count,
    };
  }

  // The step the supplier sells the purchase item in at the item's site, for every unit it sells the item in
  async findOrderMultiples(id: string, itemId: string, supplierId: string): Promise<AllocationOrderMultipleDto[]> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, itemId);
    return this.supplierItemsService.findOrderMultiplesAtSite(
      supplierId,
      { siteId: item.siteId, purchasingOrgId: purchase.purchasingOrganizationId },
      item.inventoryItemId,
    );
  }

  // What one unit of each allocation of the given items comes to from one of our sites, in the order given: its catalog's
  // price on the allocation's order day or its cost; null for an allocation to any other supplier
  async findSupplyPrices(
    allocations: PurchaseAllocationRow[],
    items: Pick<PurchaseItem, 'id' | 'siteId' | 'defaultOrderDate'>[],
    sites: NatsSiteContext[],
    { siteTaxContexts, workspace }: SupplyPriceScope,
  ): Promise<(InternalSupplyPriceDto | null)[]> {
    const itemsById = _.keyBy(items, 'id');
    const own = allocations.flatMap((row) => {
      if (row.supplyingSiteId === null) return [];
      const item = itemsById[row.purchaseItemId];
      return [
        {
          allocationId: row.id,
          receivingSiteId: item.siteId,
          supplyingSiteId: row.supplyingSiteId,
          inventoryItemId: row.inventoryItemId,
          stockQuantity: new Decimal(row.primaryUomQty),
          uomQty: row.uomQty,
          currencyCode: row.currencyCode,
          onDate: this.orderDayAt(
            row.orderDate === null ? item : { ...item, defaultOrderDate: row.orderDate },
            sites,
            'siteId',
          ),
          released: row.releasedAt !== null,
        },
      ];
    });
    if (own.length === 0) return allocations.map(() => null);
    const prices = await this.internalSupplyService.findSupplyPrices(own, siteTaxContexts, workspace);
    const priceOf = new Map(own.map(({ allocationId }, index) => [allocationId, prices[index]]));
    return allocations.map((row) => priceOf.get(row.id) ?? null);
  }

  // When each purchase item must be ordered by, in the order given: each supplier it is allocated to by that supplier's
  // own lead time at the item's site (its earliest allocation to it), the item by the earliest of them and late when any
  // supplier is; an item not allocated yet has no order-by date
  async findItemOrderBys(
    purchase: PurchaseRow,
    items: OrderByItem[],
    sites: NatsSiteContext[],
  ): Promise<ItemOrderBySchedule[]> {
    const allocationsOf = _.groupBy(
      await this.allocationsRepository.findDetailByItemIds(items.map((item) => item.id)),
      'purchaseItemId',
    );
    const leadTimes = await this.allocationLeadTimes(
      purchase,
      items.flatMap((item) =>
        (allocationsOf[item.id] ?? []).map((allocation) => ({ ...allocation, siteId: item.siteId })),
      ),
    );
    return items.map((item) => {
      const today = this.orderingService.todayAt(this.siteTimezoneOf(sites, item.siteId, 'id'));
      const orderDay = this.allocationsService.orderDayOf(item.defaultOrderDate, today);
      const bySupplier = Object.values(_.groupBy(allocationsOf[item.id] ?? [], 'supplierId')).map((ofSupplier) => {
        const schedules = ofSupplier.map((allocation) =>
          this.scheduleOf(
            item.neededBy,
            leadTimes.get(allocation.id) ?? null,
            allocation.orderDate,
            item.released,
            item.siteId,
            sites,
          ),
        );
        const [earliest] = _.sortBy(schedules, (schedule) => schedule.orderBy ?? '');
        const [{ supplierId, supplierName }] = ofSupplier;
        return {
          supplierId,
          supplierName,
          orderBy: earliest.orderBy,
          leadTimeDays: earliest.leadTimeDays,
          lateToOrder: schedules.some((schedule) => schedule.lateToOrder),
        };
      });
      const [binding] = _.sortBy(
        bySupplier.filter((supplier) => supplier.orderBy !== null),
        (supplier) => supplier.orderBy,
      );
      return {
        today,
        orderDay,
        leadTimeDays: binding ? binding.leadTimeDays : null,
        orderBy: binding ? binding.orderBy : null,
        lateToOrder: bySupplier.some((supplier) => supplier.lateToOrder),
        bySupplier,
      };
    });
  }

  // When each allocation of an item must be ordered by to arrive when the item is needed, the needed-by date less its
  // supplier's lead time in its unit at the item's site, and whether it is late to order, in the order given
  async findAllocationOrderBys(
    purchase: PurchaseRow,
    item: Pick<PurchaseItem, 'siteId' | 'neededBy'>,
    allocations: OrderByAllocation[],
    sites: NatsSiteContext[],
  ): Promise<OrderBySchedule[]> {
    const { siteId, neededBy } = item;
    const leadTimes = await this.allocationLeadTimes(
      purchase,
      allocations.map((allocation) => ({ ...allocation, siteId })),
    );
    return allocations.map((allocation) =>
      this.scheduleOf(
        neededBy,
        leadTimes.get(allocation.id) ?? null,
        allocation.orderDate,
        allocation.released,
        siteId,
        sites,
      ),
    );
  }

  // Removes an allocation while its item is not released
  async delete(id: string, allocationId: string, sites: NatsSiteContext[]): Promise<SuccessResponseDto> {
    const purchase = await this.purchasesRepository.findDetailOrThrow(id);
    const allocation = await this.allocationsRepository.findOnPurchaseOrThrow(purchase.id, allocationId);
    const item = await this.purchaseItemsRepository.findOnPurchaseOrThrow(purchase.id, allocation.purchaseItemId);
    this.itemsService.assertCallersGroup([item]);
    const supplier = await this.suppliersService.findByIdOrThrow(allocation.supplierId);
    await this.allocationsService.remove((await this.contextOf(purchase, item, supplier, sites)).context, allocation);
    return { success: true, message: `Allocation removed from "${purchase.purchaseNumber}".` };
  }

  // Rejects an internal supplier that cannot supply the item at its site in the unit (when one is set), and any price or
  // scheme for it, since a stock transfer is unpriced; an outside supplier passes
  private async assertInternalSupplies(
    supplier: Supplier,
    item: Pick<PurchaseItemRow, 'siteId' | 'inventoryItemId'>,
    change: { uomId: string | undefined; priced: boolean },
    sites: NatsSiteContext[],
    field: string,
  ): Promise<void> {
    const internal = await this.suppliersService.findInternal(supplier.id);
    if (!internal) return;
    if (change.priced) {
      throw new BadRequestException({
        label: 'No Price From Our Own Sites',
        detail:
          "This supplier is one of our sites: its company's catalog prices what it invoices, and a stock transfer has no price.",
        errors: [{ field: 'unitPrice', message: 'Leave empty for one of our sites' }],
      });
    }
    if (change.uomId === undefined) return;
    await this.suppliersService.assertInternalSupplies(
      internal,
      {
        siteId: item.siteId,
        legalEntityId: this.purchasesRepository.requireSiteOf(sites, item.siteId, field).legalEntityId,
        inventoryItemId: item.inventoryItemId,
        uomId: change.uomId,
      },
      field,
    );
  }

  // Refuses one of our own sites that would invoice the item's site for the item but whose catalog does not sell it
  private async assertOnSale(
    supplier: Supplier,
    item: Pick<PurchaseItemRow, 'siteId' | 'inventoryItemId' | 'inventoryItemName'>,
    siteTaxContexts: SiteTaxContextDto[],
  ): Promise<void> {
    if (supplier.supplyingSiteId === null) return;
    const [refusal] = await this.internalSupplyService.findSaleRefusals(
      [
        {
          receivingSiteId: item.siteId,
          supplyingSiteId: supplier.supplyingSiteId,
          inventoryItemId: item.inventoryItemId,
        },
      ],
      siteTaxContexts,
    );
    if (refusal === null) return;
    throw new BadRequestException({
      label: 'Not On Sale',
      detail: `"${item.inventoryItemName}" can't be allocated to this site of ours: ${refusal}.`,
      errors: [{ field: 'supplierId', message: refusal }],
    });
  }

  // The internal suppliers among the suppliers, keyed by supplier
  private async internalSuppliersOf(supplierIds: string[]): Promise<Map<string, InternalSupplier>> {
    const internals = await Promise.all(supplierIds.map((id) => this.suppliersService.findInternal(id)));
    return new Map(internals.flatMap((internal) => (internal ? [[internal.id, internal] as const] : [])));
  }

  // The supplier's list price for the item in the unit at the item's site in the purchase's purchasing organization on
  // the day, for that much of the unit — the price of the quantity break it reaches — or null when it has no such item
  // or no price in force
  private async listPriceOn(
    purchase: PurchaseRow,
    item: Pick<PurchaseItem, 'inventoryItemId' | 'siteId'>,
    supplierId: string,
    uomId: string,
    onDate: string,
    uomQty: number,
  ): Promise<ListPrice | null> {
    const supplierItem = await this.supplierItemsService.findByItemAndUnit(supplierId, item.inventoryItemId, uomId);
    if (!supplierItem) return null;
    const price = await this.supplierItemPricesService.resolvePriceForOrderLine(
      supplierItem.id,
      { siteId: item.siteId, purchasingOrgId: purchase.purchasingOrganizationId },
      onDate,
    );
    if (!price) return null;
    return {
      currencyCode: price.currencyCode,
      unitPrice: unitPriceAt(price, uomQty),
      contentUomId: price.contentUomId,
      contentUnitPrice: contentUnitPriceAt(price, uomQty),
      priceSource: PurchasesAllocationsService.sourceOf(price),
      schemeBuyQty: price.schemeBuyQty,
      schemeFreeQty: price.schemeFreeQty,
    };
  }

  // What a list-priced allocation is priced at again: the list price with its scheme, or unpriced in its currency when
  // the list has none in force
  private pricingOf(listPrice: ListPrice | null, currencyCode: string): AllocationPricing {
    return (
      listPrice ?? {
        currencyCode,
        unitPrice: null,
        ...NO_CONTENT_PRICE,
        priceSource: null,
        schemeBuyQty: null,
        schemeFreeQty: null,
      }
    );
  }

  // The day an item's allocation is priced and sourced on: the given default order date, else today at its site
  private orderDayAt(item: DatedItem, sites: NatsSiteContext[], field: string): string {
    return this.allocationsService.orderDayOf(
      item.defaultOrderDate,
      this.orderingService.todayAt(this.siteTimezoneOf(sites, item.siteId, field)),
    );
  }

  // Each allocation's supplier lead time in its unit at its item's site, keyed by allocation; one lookup per supplier and
  // site
  private async allocationLeadTimes(
    purchase: PurchaseRow,
    allocations: (Pick<PurchaseItemAllocation, 'id' | 'supplierId' | 'uomId'> & {
      inventoryItemId: string;
      siteId: string;
    })[],
  ): Promise<Map<string, number | null>> {
    const leadTimes = new Map<string, number | null>();
    await Promise.all(
      Object.values(_.groupBy(allocations, (allocation) => `${allocation.supplierId}|${allocation.siteId}`)).map(
        async (ofSupplier) => {
          const [{ supplierId, siteId }] = ofSupplier;
          const terms = await this.supplierItemsService.findTermsAtSite(
            supplierId,
            { siteId, purchasingOrgId: purchase.purchasingOrganizationId },
            ofSupplier,
          );
          for (const allocation of ofSupplier) {
            leadTimes.set(
              allocation.id,
              terms.get(SupplierItemsDomainService.termsKey(allocation))?.leadTimeDays ?? null,
            );
          }
        },
      ),
    );
    return leadTimes;
  }

  // A line's order-by date from when it is needed and its supplier's lead time, and whether its order day (its order date,
  // else today at its site) is past it while the line is not released
  private scheduleOf(
    neededBy: string | null,
    leadTimeDays: number | null,
    orderDate: string | null,
    released: boolean,
    siteId: string,
    sites: NatsSiteContext[],
  ): OrderBySchedule {
    const orderBy = this.allocationsService.orderByOf(neededBy, leadTimeDays);
    const today = this.orderingService.todayAt(this.siteTimezoneOf(sites, siteId, 'id'));
    const orderDay = this.allocationsService.orderDayOf(orderDate, today);
    return {
      today,
      orderDay,
      leadTimeDays,
      orderBy,
      lateToOrder: this.allocationsService.isLateToOrder(orderBy, orderDay, released),
    };
  }

  // The timezone of one of the purchasing organization's sites, when it has one
  private siteTimezoneOf(sites: NatsSiteContext[], siteId: string, field: string): string | undefined {
    return this.purchasesRepository.requireSiteOf(sites, siteId, field).timezone || undefined;
  }

  // The step each supplier sells each item in its unit in at the site; one lookup per supplier and site
  private async orderMultiplesOf(
    purchase: PurchaseRow,
    lines: OrderedUnit[],
  ): Promise<{ of: (line: OrderedUnit) => number | null }> {
    const keyOf = (line: OrderedUnit) =>
      `${line.supplierId}|${line.siteId}|${SupplierItemsDomainService.termsKey(line)}`;
    const multiples = new Map<string, number | null>();
    await Promise.all(
      Object.values(_.groupBy(lines, (line) => `${line.supplierId}|${line.siteId}`)).map(async (ofSupplier) => {
        const [{ supplierId, siteId }] = ofSupplier;
        const terms = await this.supplierItemsService.findTermsAtSite(
          supplierId,
          { siteId, purchasingOrgId: purchase.purchasingOrganizationId },
          ofSupplier,
        );
        for (const line of ofSupplier) {
          const ofLine = terms.get(SupplierItemsDomainService.termsKey(line));
          if (ofLine) multiples.set(keyOf(line), ofLine.orderMultiple);
        }
      }),
    );
    return { of: (line) => multiples.get(keyOf(line)) ?? null };
  }

  // Gathers what caps an allocation of the item in the unit: the item's need, one unit's primary quantity and the step
  // the supplier sells it in, with the names a refusal quotes, and that quantity exactly for converting into the unit
  private async needOf(
    purchase: PurchaseRow,
    item: PurchaseItemRow,
    supplierId: string,
    uomId: string,
  ): Promise<QuantifiedNeed> {
    const ordered = { supplierId, siteId: item.siteId, inventoryItemId: item.inventoryItemId, uomId };
    const [factors, [unit], multiples] = await Promise.all([
      this.uomConversionsService.resolveFactors([{ inventoryItemId: item.inventoryItemId, uomId }]),
      this.uomConversionsService.findUnitRatios(item.inventoryItemId, item.primaryUomId, [uomId]),
      this.orderMultiplesOf(purchase, [ordered]),
    ]);
    const unitSize = factors.get(item.inventoryItemId, uomId);
    if (!unit || !unitSize) {
      throw new BadRequestException({
        label: 'Unit Not Convertible',
        detail: `"${item.inventoryItemName}" has no conversion to ${item.primaryUomSymbol} for this unit.`,
        errors: [{ field: 'uomId', message: `No conversion to ${item.primaryUomSymbol}` }],
      });
    }
    return {
      inventoryItemName: item.inventoryItemName,
      primaryQty: item.primaryQty,
      primaryUomSymbol: item.primaryUomSymbol,
      unitPrimaryQty: unitSize.toDecimalPlaces(3).toNumber(),
      uomSymbol: unit.symbol,
      orderMultiple: multiples.of(ordered),
      uomDecimals: unit.decimals,
      unitSize,
    };
  }

  // Expresses the quantity in the unit it is ordered in by the unit's exact size, refusing one that does not come to an
  // exact number of that unit at the decimals it takes
  private quantityIn(need: QuantifiedNeed, primaryUomQty: number): AllocationQuantity {
    const exact = new Decimal(primaryUomQty).dividedBy(need.unitSize);
    const uomQty = exact.toDecimalPlaces(need.uomDecimals);
    if (!uomQty.eq(exact)) {
      throw new BadRequestException({
        label: 'Inexact Quantity',
        detail: `${primaryUomQty} ${need.primaryUomSymbol} of "${need.inventoryItemName}" does not come to an exact number of ${need.uomSymbol}.`,
        errors: [{ field: 'primaryQty', message: `Not an exact number of ${need.uomSymbol}` }],
      });
    }
    return { uomQty: uomQty.toNumber(), primaryUomQty };
  }

  // Gathers what an allocation change is checked against: the purchase, the item and its release, the supplier, whether
  // its invoice prices it at the item's site and the currencies its terms in the purchase's purchasing organization
  // order in, with the default; the supplier must be orderable at the item's site and enrolled in its legal entity
  private async contextOf(
    purchase: PurchaseRow,
    item: Pick<PurchaseItemRow, 'id' | 'releasedAt' | 'siteId'>,
    supplier: Supplier,
    sites: NatsSiteContext[],
  ): Promise<{ context: AllocationContext; currencyCode: string }> {
    const site = this.purchasesRepository.requireSiteOf(sites, item.siteId, 'purchaseItemId');
    const terms = this.supplierTermsService.requireActiveSnapshot(
      await this.supplierTermsService.findPurchasingSnapshot(supplier.id, item.siteId, {
        purchasingOrganizationId: purchase.purchasingOrganizationId,
        legalEntityId: site.legalEntityId,
      }),
    );
    return {
      context: {
        purchase,
        item,
        supplierId: supplier.id,
        allowsUnpriced: allowsUnpriced(terms.purchaseWay),
        supplierCurrencies: terms.currencyCodes,
      },
      currencyCode: terms.currencyCode,
    };
  }

  // Where a resolved list price comes from: the price in force, or the site's last order of the item
  private static sourceOf(price: OrderLinePrice): ListPriceSource {
    return price.lastOrder ? LinePriceSourceValues.LAST_ORDER : LinePriceSourceValues.PRICE_LIST;
  }

  // Of quotation lines grouped by their purchase item's site, those the site's sourcing rules don't allow the supplier for
  // on the item's order day
  private async findDisallowedLineIds(
    termsBySite: Record<string, (PurchaseQuotationItemTermsDto & { purchaseItemId: string })[]>,
    dayOfItem: Map<string, string>,
  ): Promise<Set<string>> {
    const found = await Promise.all(
      Object.entries(termsBySite).flatMap(([siteId, ofSite]) =>
        Object.entries(_.groupBy(ofSite, 'supplierId')).map(async ([supplierId, terms]) => {
          const unsourced = await this.purchasingRulesService.findUnsourcedItemIds(
            supplierId,
            siteId,
            terms.map((term) => ({
              inventoryItemId: term.inventoryItemId,
              uomId: term.uomId,
              onDate: dayOfItem.get(term.purchaseItemId),
            })),
          );
          return terms.filter((term) => unsourced.has(term.inventoryItemId)).map((term) => term.id);
        }),
      ),
    );
    return new Set(found.flat());
  }
}
