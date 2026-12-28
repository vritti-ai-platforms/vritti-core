import { freezeStep, type PricedStep } from '@domain/catalogs/pricing/price-engine';
import {
  CatalogPricingDomainService,
  type ListedItemVariant,
  type PricedListing,
} from '@domain/catalogs/services/catalog-pricing.service';
import { CatalogsDomainService } from '@domain/catalogs/services/catalogs.service';
import { DeliveryAllocationsDomainService } from '@domain/delivery-allocations/services/delivery-allocations.service';
import { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { orderStockQuantityOf } from '@domain/outbound-deliveries/delivery-line-quantities';
import type { OutboundDeliveryItemRow } from '@domain/outbound-deliveries/repositories/outbound-deliveries.repository';
import {
  OutboundDeliveriesDomainService,
  type OutboundDeliveryShortfall,
} from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import type { PurchaseOrderItemRow } from '@domain/purchase-order-items/repositories/purchase-order-items.repository';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import { SupplierLeEnrollmentsDomainService } from '@domain/supplier-le-enrollments/services/supplier-le-enrollments.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { formatISO } from 'date-fns';
import {
  type Catalog,
  LinePriceSourceValues,
  type OutboundDelivery,
  type OutboundDeliveryItem,
  OutboundDeliveryKindValues,
  PurchaseOrderStatusValues,
} from '@/db/schema';

import type { InternalCatalogPriceDto } from '../dto/entity/internal-catalog-price.dto';
import { type InternalSupplyPriceDto, InternalSupplyPriceKindValues } from '../dto/entity/internal-supply-price.dto';
import {
  type PurchaseOrderLineCostDto,
  type PurchaseOrderSupplyCostDto,
  PurchaseOrderSupplyCostKindValues,
  type PurchaseOrderSupplyTotalDto,
} from '../dto/entity/purchase-order-supply-cost.dto';
import type { InternalCatalogPricesQueryDto } from '../dto/request/internal-catalog-prices-query.dto';

// What a PO line still orders, in its item's stock unit
function openQuantityOf(line: PurchaseOrderItemRow): number {
  return new Decimal(line.primaryUomQty).minus(line.cancelledPrimaryQty).toNumber();
}

// What a PO line of an item counted in pieces still orders, in whole pieces; refused when it is ordered in another unit or
// comes to part of a piece, as only whole pieces are packed
function openPiecesOf(line: PurchaseOrderItemRow, pieceUnit: { uomId: string; symbol: string }): number {
  const pieces = piecesOf(line, openQuantityOf(line));
  if (line.uomId === pieceUnit.uomId && pieces.isInteger()) return pieces.toNumber();
  throw new ConflictException({
    label: 'Order by the Piece',
    detail: `"${line.inventoryItemName}" is counted in pieces of their own weight, so our sites send it to each other in whole ${pieceUnit.symbol}. Order it in ${pieceUnit.symbol}.`,
  });
}

// How many pieces of a PO line ordered by the piece a quantity of its item's stock unit is
function piecesOf(line: PurchaseOrderItemRow, stockQuantity: Decimal.Value): Decimal {
  return new Decimal(stockQuantity).times(line.uomQty).dividedBy(line.primaryUomQty).toDecimalPlaces(3);
}

// A quantity of stock counted in the sales unit of the product the catalog sells it as
function salesQuantityOf(stockQuantity: Decimal.Value, variant: ListedItemVariant): Decimal {
  return new Decimal(stockQuantity).dividedBy(variant.stockUnitsPerSalesUnit);
}

// Whether a quantity of stock comes to a sales quantity an order line can hold, which keeps three decimals
function countableIn(stockQuantity: Decimal.Value, variant: ListedItemVariant): boolean {
  return salesQuantityOf(stockQuantity, variant).decimalPlaces() <= 3;
}

// Why a supplying site sells our other sites nothing, or not an item
const noSalesArea = (site: SiteTaxContextDto) => `${site.name} has no internal supply sales area`;
const noCatalog = (site: SiteTaxContextDto) => `${site.name} has no catalog to sell from`;
const notOnSale = (catalogName: string) => `Not on sale in "${catalogName}"`;

// Whether stock between two of our sites is invoiced: to another company, or another tax registration of the same one
export function invoiceFollows({ receivingSite, supplyingSite }: InternalSupplySites): boolean {
  return (
    receivingSite.legalEntityId !== supplyingSite.legalEntityId ||
    receivingSite.registrationId !== supplyingSite.registrationId
  );
}

// A stock item of a PO as the supplying company sells it: the product its catalog has on sale for it, the steps of the
// pricing scheme that priced it, and the price a stock unit comes to before tax
interface InternalSale {
  variant: ListedItemVariant;
  steps: PricedStep[];
  stockUnitPrice: bigint;
}

// The two sites of a PO to one of our own sites
export interface InternalSupplySites {
  receivingSite: SiteTaxContextDto;
  supplyingSite: SiteTaxContextDto;
}

// The workspace an order to one of our sites is worked on from: only a purchasing organization reads the supplying
// company's catalog and prices from it
export type BuyingWorkspace = Pick<NatsHeaders, 'purchasingOrgId'>;

// An item one of our sites would supply another
export interface InternalSupplyRequest {
  receivingSiteId: string;
  supplyingSiteId: string;
  inventoryItemId: string;
}

// An item one of our sites would supply another, as it is to be ordered: how much of it in its stock unit, in which
// currency and on what day
export interface InternalOrderRequest extends InternalSupplyRequest {
  stockQuantity: Decimal;
  currencyCode: string;
  onDate: string;
}

// An order to price for showing: also how much of its unit it is, and whether it is already on its way to an order
export interface InternalSupplyPriceRequest extends InternalOrderRequest {
  uomQty: number;
  released: boolean;
}

// How an order to one of our sites prices: with no invoice and so no price, not at all and why, or at a price for one
// stock unit before tax
type InternalOrderPricing =
  | { kind: 'noInvoice' }
  | { kind: 'refused'; refusal: string }
  | { kind: 'priced'; stockUnitPrice: bigint };

// The price of one stock unit when a quantity of stock comes to an amount, rounded once
function stockUnitPriceOf(netValue: bigint, stock: Decimal): bigint {
  return BigInt(new Decimal(netValue.toString()).dividedBy(stock).toFixed(0, Decimal.ROUND_HALF_UP));
}

// What a quantity of stock comes to at a price for one stock unit
function stockValueAt(stockUnitPrice: bigint, stock: Decimal.Value): bigint {
  return BigInt(new Decimal(stockUnitPrice.toString()).times(stock).toFixed(0, Decimal.ROUND_HALF_UP));
}

const noSupplyPrice = (reason: string): InternalSupplyPriceDto => ({
  kind: InternalSupplyPriceKindValues.NONE,
  reason,
});

// What a catalog charges for the items asked for: the product each is sold as, and its price for the stock asked for or
// why it has none
interface InternalQuote {
  catalogName: string;
  listed: Map<string, ListedItemVariant>;
  quotes: Map<string, { stock: Decimal; price: PricedListing['price'] }>;
}

// What the catalog of a site's internal supply sales area sells of the items asked for, or why it sells nothing
type InternalListing =
  | { refusal: string }
  | { refusal: null; catalog: Catalog; listed: Map<string, ListedItemVariant> };

@Injectable()
export class InternalSupplyService {
  private readonly logger = new Logger(InternalSupplyService.name);

  constructor(
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly supplierLeEnrollmentsService: SupplierLeEnrollmentsDomainService,
    private readonly partiesService: PartiesDomainService,
    private readonly ordersService: OrdersDomainService,
    private readonly allocationsService: DeliveryAllocationsDomainService,
    private readonly deliveriesService: OutboundDeliveriesDomainService,
    private readonly siteWorkspacesService: SiteWorkspacesDomainService,
    private readonly catalogsService: CatalogsDomainService,
    private readonly pricingService: CatalogPricingDomainService,
    private readonly valuationService: ItemValuationDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Readies a PO to one of our sites for confirming, in the caller's transaction: the sites given are the PO's, a sale to
  // another of our companies needs the supplier enrolled in the buying legal entity, one country and both sites
  // registered, and whenever an invoice follows — another company, or another tax registration of the same one — a
  // purchasing organization prices each line by the catalog of the sales area the supplying site supplies our other
  // sites under; any other workspace keeps the prices the lines took from it. Returns whether an invoice follows
  async prepare(
    po: PurchaseOrderRow,
    lines: PurchaseOrderItemRow[],
    sites: InternalSupplySites,
    workspace: BuyingWorkspace,
  ): Promise<{ invoiceExpected: boolean }> {
    this.assertSitesOf(po, sites);
    if (lines.length === 0) {
      throw new BadRequestException({ label: 'Nothing Ordered', detail: `Add items to "${po.poNumber}" first.` });
    }
    if (invoiceFollows(sites) && !workspace.purchasingOrgId) return this.keepCatalogPrices(po, lines, sites);
    return this.price(po, lines, sites);
  }

  // Prices a draft PO to one of our sites again after its lines changed, in the caller's transaction, so each line
  // shows what the supplying company charges for it before the PO is sent; a PO with no lines has nothing to price
  async priceDraft(po: PurchaseOrderRow, sites: InternalSupplySites): Promise<void> {
    this.assertSitesOf(po, sites);
    const lines = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([po.id]);
    if (lines.length > 0) await this.price(po, lines, sites);
  }

  // Takes a PO an invoice follows with the prices its lines hold from the supplying company's catalog, which only a
  // purchasing organization reads; refuses one with a line that catalog has not priced
  private async keepCatalogPrices(
    po: PurchaseOrderRow,
    lines: PurchaseOrderItemRow[],
    sites: InternalSupplySites,
  ): Promise<{ invoiceExpected: boolean }> {
    if (sites.receivingSite.legalEntityId !== sites.supplyingSite.legalEntityId)
      await this.assertIntercompany(po, sites);
    const unpriced = lines.filter((line) => line.priceSource !== LinePriceSourceValues.CATALOG);
    if (unpriced.length > 0) {
      throw new BadRequestException({
        label: 'Not Priced Yet',
        detail: `${unpriced.map((line) => line.inventoryItemName).join(', ')} on "${po.poNumber}" ${unpriced.length === 1 ? 'has' : 'have'} no price from ${sites.supplyingSite.name}'s catalog. Send the order from its purchasing organization, which prices it.`,
      });
    }
    return { invoiceExpected: true };
  }

  // Prices a PO's lines where an invoice follows — another company, or another tax registration of the same one — by
  // the catalog of the sales area the supplying site supplies our other sites under, keeping on each line the steps
  // that priced it. Returns whether an invoice follows
  private async price(
    po: PurchaseOrderRow,
    lines: PurchaseOrderItemRow[],
    sites: InternalSupplySites,
  ): Promise<{ invoiceExpected: boolean }> {
    const { receivingSite, supplyingSite } = sites;
    if (receivingSite.legalEntityId !== supplyingSite.legalEntityId) await this.assertIntercompany(po, sites);
    const invoiceExpected = invoiceFollows(sites);
    if (!invoiceExpected) return { invoiceExpected };

    if (po.currencyCode !== supplyingSite.currencyCode) {
      throw new BadRequestException({
        label: 'Other Currency',
        detail: `"${po.poNumber}" is in ${po.currencyCode}; the supplying site keeps its stock in ${supplyingSite.currencyCode}.`,
      });
    }
    const sold = await this.sellFromCatalog(po, lines, sites);
    await this.purchaseOrderItemsService.setCatalogPrices(
      lines,
      new Map(
        lines.flatMap((line) => {
          const item = sold.get(line.inventoryItemId);
          return item
            ? [[line.id, { stockUnitPrice: item.stockUnitPrice, priceSteps: item.steps.map(freezeStep) }] as const]
            : [];
        }),
      ),
    );
    await this.purchaseOrdersService.syncTotalAmount(po.id);
    return { invoiceExpected };
  }

  // What the supplying company's catalog charges our other sites for one unit of an item, from each supplying site
  // given, on a day: the price of one of the catalog's sales units spread over the stock it holds, in the unit asked
  // for, before tax — and, when a quantity is asked for, what one unit costs at that quantity by the catalog's
  // quantity scales. A site whose stock moves with no invoice, has no internal supply
  // sales area or catalog, or whose catalog does not sell or price the item answers with why instead; so does every
  // site outside a purchasing organization, which alone reads those catalogs
  async findCatalogPrices(
    query: InternalCatalogPricesQueryDto,
    workspace: BuyingWorkspace,
  ): Promise<InternalCatalogPriceDto[]> {
    const { receivingSite, inventoryItemId, uomId } = query;
    const onDate = query.onDate ? query.onDate : formatISO(new Date(), { representation: 'date' });
    const [stockPerUnit, units] = await Promise.all([
      this.uomConversionsService.toPrimaryUomQuantity(inventoryItemId, uomId, 1),
      this.uomConversionsService.findBaseUnitSizes([uomId]),
    ]);
    const unit = units.get(uomId);
    const orderedStock = query.quantity === undefined ? undefined : new Decimal(stockPerUnit).times(query.quantity);
    if (!unit)
      throw new BadRequestException({ label: 'Unit Not Found', detail: 'The unit to price in was not found.' });
    const prices: InternalCatalogPriceDto[] = [];
    for (const supplyingSite of query.supplyingSites) {
      const sites = { receivingSite, supplyingSite };
      const none = (note: string): InternalCatalogPriceDto => ({
        supplyingSiteId: supplyingSite.siteId,
        price: null,
        note,
      });
      if (!invoiceFollows(sites)) {
        prices.push(none('Stock transfer with no invoice, so no price'));
        continue;
      }
      if (!workspace.purchasingOrgId) {
        prices.push(none('Priced by the purchasing organization'));
        continue;
      }
      if (!supplyingSite.internalSupply) {
        prices.push(none(noSalesArea(supplyingSite)));
        continue;
      }
      // One sales unit of whatever the catalog sells the item as
      const quote = await this.quoteFromCatalog(
        sites,
        onDate,
        [inventoryItemId],
        (_item, variant) => new Decimal(variant.stockUnitsPerSalesUnit),
      );
      const sold = quote?.quotes.get(inventoryItemId);
      if (!quote || !sold) {
        prices.push(none(quote ? notOnSale(quote.catalogName) : noCatalog(supplyingSite)));
        continue;
      }
      if (!sold.price.priced) {
        prices.push(none(`Not priced yet: ${sold.price.reason}`));
        continue;
      }
      // One unit at the catalog's price for a single sales unit, and — when a quantity is asked for — at the price its
      // quantity scales give that much
      const perUnit = (netValue: bigint, stock: Decimal): bigint =>
        BigInt(new Decimal(netValue.toString()).dividedBy(stock).times(stockPerUnit).toFixed(0, Decimal.ROUND_HALF_UP));
      const unitPrice = perUnit(sold.price.netValue, sold.stock);
      const atQuantity =
        orderedStock === undefined
          ? undefined
          : (await this.quoteFromCatalog(sites, onDate, [inventoryItemId], () => orderedStock))?.quotes.get(
              inventoryItemId,
            );
      const quantityUnitPrice =
        atQuantity?.price.priced === true ? perUnit(atQuantity.price.netValue, atQuantity.stock) : null;
      const charged = quantityUnitPrice === null ? [unitPrice] : [unitPrice, quantityUnitPrice];
      const amount = (minor: bigint) => CurrencyAmountDto.from(minor, supplyingSite.currencyCode);
      prices.push({
        supplyingSiteId: supplyingSite.siteId,
        price: {
          unitPrice: amount(unitPrice),
          contentPrice: null,
          uomId,
          uomSymbol: unit.symbol,
          schemeBuyQty: null,
          schemeFreeQty: null,
          scales: [],
          lowestUnitPrice: amount(charged.reduce((least, next) => (next < least ? next : least))),
          highestUnitPrice: amount(charged.reduce((most, next) => (next > most ? next : most))),
          quantityUnitPrice: quantityUnitPrice === null ? null : amount(quantityUnitPrice),
          quantityContentUnitPrice: null,
          lastOrder: null,
        },
        note: null,
      });
    }
    return prices;
  }

  // Why each item can't be supplied to its site by one of our sites, in the order asked, or null where it can: when an
  // invoice follows, the catalog of the sales area the supplying site sells to our other sites under has to have the
  // item on sale. Stock that moves with no invoice needs no catalog. One catalog read per supplying site
  async findSaleRefusals(requests: InternalSupplyRequest[], contexts: SiteTaxContextDto[]): Promise<(string | null)[]> {
    const refusals = requests.map((): string | null => null);
    const invoiced = requests.flatMap((request, index) => {
      const sites = this.sitesOf(request, contexts);
      return invoiceFollows(sites) ? [{ index, request, supplyingSite: sites.supplyingSite }] : [];
    });
    for (const ofSite of Object.values(_.groupBy(invoiced, 'supplyingSite.siteId'))) {
      const [{ supplyingSite }] = ofSite;
      const listing = await this.findListing(
        supplyingSite,
        ofSite.map(({ request }) => request.inventoryItemId),
      );
      for (const { index, request } of ofSite) {
        if (listing.refusal !== null) refusals[index] = listing.refusal;
        else if (!listing.listed.has(request.inventoryItemId)) refusals[index] = notOnSale(listing.catalog.name);
      }
    }
    return refusals;
  }

  // Why each item can't be ordered from one of our sites as asked, in the order asked, or null where it can: when an
  // invoice follows, both sites have to be able to trade and the supplying company's catalog has to sell the item, in
  // that quantity, at a price on the day. One pricing per pair of sites and day
  async findPriceRefusals(orders: InternalOrderRequest[], contexts: SiteTaxContextDto[]): Promise<(string | null)[]> {
    const pricings = await this.priceOrders(orders, contexts);
    return pricings.map((pricing) => (pricing.kind === 'refused' ? pricing.refusal : null));
  }

  // What one unit of each order from one of our sites comes to, in the order asked: the catalog's price on the order's
  // day where an invoice follows, unless it is released and so priced on its PO, and otherwise what the supplying site
  // values the item at. Only a purchasing organization reads both
  async findSupplyPrices(
    requests: InternalSupplyPriceRequest[],
    contexts: SiteTaxContextDto[],
    workspace: BuyingWorkspace,
  ): Promise<InternalSupplyPriceDto[]> {
    if (!workspace.purchasingOrgId) {
      return requests.map(() => noSupplyPrice('Shown to the purchasing organization'));
    }
    const prices = requests.map(() => noSupplyPrice('Priced on its order'));
    const indexed = requests.map((request, index) => ({ index, request, sites: this.sitesOf(request, contexts) }));
    const [invoiced, moved] = _.partition(indexed, ({ sites }) => invoiceFollows(sites));
    const unitPriceOf = (request: InternalSupplyPriceRequest, stockUnitPrice: bigint, currencyCode: string) =>
      CurrencyAmountDto.from(
        stockValueAt(stockUnitPrice, request.stockQuantity.dividedBy(request.uomQty)),
        currencyCode,
      );
    for (const ofSite of Object.values(_.groupBy(moved, 'request.supplyingSiteId'))) {
      const { supplyingSite } = ofSite[0].sites;
      const costs = await this.valuationService.findPrices(
        supplyingSite.siteId,
        ofSite.map(({ request }) => request.inventoryItemId),
      );
      for (const { index, request } of ofSite) {
        const cost = costs.get(request.inventoryItemId);
        prices[index] =
          cost === undefined
            ? noSupplyPrice(`${supplyingSite.name} has no cost price yet`)
            : {
                kind: InternalSupplyPriceKindValues.COST,
                unitPrice: unitPriceOf(request, cost, supplyingSite.currencyCode),
              };
      }
    }
    const open = invoiced.filter(({ request }) => !request.released);
    const pricings = await this.priceOrders(
      open.map(({ request }) => request),
      contexts,
    );
    for (const [position, { index, request, sites }] of open.entries()) {
      const pricing = pricings[position];
      if (pricing.kind === 'refused') prices[index] = noSupplyPrice(pricing.refusal);
      if (pricing.kind === 'priced') {
        prices[index] = {
          kind: InternalSupplyPriceKindValues.CATALOG,
          unitPrice: unitPriceOf(request, pricing.stockUnitPrice, sites.supplyingSite.currencyCode),
        };
      }
    }
    return prices;
  }

  // What a PO's lines cost the site of ours that supplies them, at what that site values each item at today, when no
  // invoice follows; the goods still move at its cost on the day they ship. A PO to an outside supplier, or one an
  // invoice follows, stands at its own prices, and a site is told only that the cost is not shown to it
  async findPurchaseOrderCost(
    purchaseOrderId: string,
    sites: InternalSupplySites | undefined,
    readsCost: boolean,
  ): Promise<PurchaseOrderSupplyCostDto> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(purchaseOrderId);
    if (po.supplyingSiteId === null || !sites) return { kind: PurchaseOrderSupplyCostKindValues.PRICED };
    this.assertSitesOf(po, sites);
    if (invoiceFollows(sites)) return { kind: PurchaseOrderSupplyCostKindValues.PRICED };
    if (!readsCost) return { kind: PurchaseOrderSupplyCostKindValues.NOT_SHOWN };
    const { supplyingSite } = sites;
    const rows = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([po.id]);
    const costs = await this.valuationService.findPrices(
      supplyingSite.siteId,
      rows.map((row) => row.inventoryItemId),
    );
    const amount = (minor: bigint) => CurrencyAmountDto.from(minor, supplyingSite.currencyCode);
    let total: bigint | null = 0n;
    const lines = rows.map((row): PurchaseOrderLineCostDto => {
      const cost = costs.get(row.inventoryItemId);
      if (cost === undefined) {
        total = null;
        return { purchaseOrderItemId: row.id, cost: null };
      }
      const lineTotal = stockValueAt(cost, row.primaryUomQty);
      if (total !== null) total += lineTotal;
      return {
        purchaseOrderItemId: row.id,
        cost: {
          unitCost: amount(stockValueAt(cost, new Decimal(row.primaryUomQty).dividedBy(row.uomQty))),
          totalCost: amount(lineTotal),
        },
      };
    });
    return {
      kind: PurchaseOrderSupplyCostKindValues.COST,
      lines,
      totalCost: total === null ? null : amount(total),
    };
  }

  // What each PO to one of our sites comes to, for a list of them: as findPurchaseOrderCost says it for one, reading every
  // PO's lines together and each supplying site's costs once
  async findPurchaseOrderTotals(
    orders: { id: string; siteId: string; supplyingSiteId: string }[],
    contexts: SiteTaxContextDto[],
    readsCost: boolean,
  ): Promise<PurchaseOrderSupplyTotalDto[]> {
    const sited = orders.map((order) => ({
      id: order.id,
      sites: this.sitesOf({ receivingSiteId: order.siteId, supplyingSiteId: order.supplyingSiteId }, contexts),
    }));
    const uninvoiced = readsCost ? sited.filter(({ sites }) => !invoiceFollows(sites)) : [];
    const rows =
      uninvoiced.length > 0
        ? await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds(uninvoiced.map(({ id }) => id))
        : [];
    const linesOf = _.groupBy(rows, (row) => row.purchaseOrderId);
    const totals = new Map<string, CurrencyAmountDto | null>();
    for (const ofSite of Object.values(_.groupBy(uninvoiced, ({ sites }) => sites.supplyingSite.siteId))) {
      const { supplyingSite } = ofSite[0].sites;
      const lines = ofSite.flatMap(({ id }) => linesOf[id] ?? []);
      const costs = await this.valuationService.findPrices(
        supplyingSite.siteId,
        lines.map((line) => line.inventoryItemId),
      );
      for (const { id } of ofSite) {
        const lineTotals = (linesOf[id] ?? []).map((line) => {
          const cost = costs.get(line.inventoryItemId);
          return cost === undefined ? null : stockValueAt(cost, line.primaryUomQty);
        });
        const total = lineTotals.reduce((sum, value) => (sum === null || value === null ? null : sum + value), 0n);
        totals.set(id, total === null ? null : CurrencyAmountDto.from(total, supplyingSite.currencyCode));
      }
    }
    return sited.map(({ id, sites }): PurchaseOrderSupplyTotalDto => {
      if (invoiceFollows(sites))
        return { purchaseOrderId: id, total: { kind: PurchaseOrderSupplyCostKindValues.PRICED } };
      const totalCost = totals.get(id);
      return {
        purchaseOrderId: id,
        total:
          totalCost === undefined
            ? { kind: PurchaseOrderSupplyCostKindValues.NOT_SHOWN }
            : { kind: PurchaseOrderSupplyCostKindValues.COST, totalCost },
      };
    });
  }

  // Prices orders to our sites by the supplying companies' catalogs, in the order asked, one pricing per pair of sites
  // and day for everything asked of an item between them
  private async priceOrders(
    orders: InternalOrderRequest[],
    contexts: SiteTaxContextDto[],
  ): Promise<InternalOrderPricing[]> {
    const pricings = orders.map((): InternalOrderPricing => ({ kind: 'noInvoice' }));
    const indexed = orders.map((order, index) => ({ index, order }));
    const groups = _.groupBy(
      indexed,
      ({ order }) => `${order.receivingSiteId}|${order.supplyingSiteId}|${order.onDate}`,
    );
    for (const group of Object.values(groups)) {
      const [{ order: first }] = group;
      const sites = this.sitesOf(first, contexts);
      if (!invoiceFollows(sites)) continue;
      const stockOf = new Map<string, Decimal>();
      for (const { order } of group) {
        const asked = stockOf.get(order.inventoryItemId);
        stockOf.set(order.inventoryItemId, asked ? asked.plus(order.stockQuantity) : order.stockQuantity);
      }
      const { supplyingSite } = sites;
      const untradable = this.intercompanyRefusal(sites);
      const quote =
        untradable === null && supplyingSite.internalSupply
          ? await this.quoteFromCatalog(sites, first.onDate, [...stockOf.keys()], (id) => stockOf.get(id))
          : null;
      for (const { index, order } of group) {
        if (untradable !== null) pricings[index] = { kind: 'refused', refusal: untradable.detail };
        else if (!supplyingSite.internalSupply) {
          pricings[index] = { kind: 'refused', refusal: noSalesArea(supplyingSite) };
        } else if (!quote) pricings[index] = { kind: 'refused', refusal: noCatalog(supplyingSite) };
        else pricings[index] = this.orderPricing(order, supplyingSite, quote);
      }
    }
    return pricings;
  }

  // The two sites of a supply among the site contexts sent with the request, refusing one that was not sent
  sitesOf(
    supply: Pick<InternalSupplyRequest, 'receivingSiteId' | 'supplyingSiteId'>,
    contexts: SiteTaxContextDto[],
  ): InternalSupplySites {
    const receivingSite = contexts.find((site) => site.siteId === supply.receivingSiteId);
    const supplyingSite = contexts.find((site) => site.siteId === supply.supplyingSiteId);
    if (receivingSite && supplyingSite) return { receivingSite, supplyingSite };
    throw new BadRequestException({
      label: 'Site Details Missing',
      detail: 'What the receiving or the supplying site buys and sells under was not sent with the request.',
    });
  }

  // Prices what a PO orders from the supplying site as that site's company sells it to our other sites: each stock
  // item as the product its sales area's catalog has on sale that is made of that item alone, for the stock the PO
  // still orders of it, by the catalog's pricing scheme with the buying company as the customer and the supplying
  // site's valuation as the cost. Tax is not part of the price; it comes on the invoice. Refuses a supplying site
  // with no internal supply sales area, an item the catalog has no such product on sale for, a quantity that cannot
  // be counted in what the catalog sells it by, and a line the scheme gives no price
  private async sellFromCatalog(
    po: PurchaseOrderRow,
    lines: PurchaseOrderItemRow[],
    sites: InternalSupplySites,
  ): Promise<Map<string, InternalSale>> {
    const stockOf = new Map<string, Decimal>();
    for (const line of lines) {
      const ordered = stockOf.get(line.inventoryItemId);
      stockOf.set(line.inventoryItemId, new Decimal(openQuantityOf(line)).plus(ordered ? ordered : 0));
    }
    const nameOf = new Map(lines.map((line) => [line.inventoryItemId, line.inventoryItemName]));
    const quote = await this.quoteFromCatalog(sites, po.orderDate, [...stockOf.keys()], (inventoryItemId) =>
      stockOf.get(inventoryItemId),
    );
    if (!quote) {
      throw new NotFoundException({
        label: 'No Catalog',
        detail: `${noCatalog(sites.supplyingSite)}, so "${po.poNumber}" can't be priced.`,
      });
    }
    const { catalogName, listed, quotes } = quote;
    const unlisted = [...stockOf.keys()].filter((inventoryItemId) => !listed.has(inventoryItemId));
    if (unlisted.length > 0) {
      throw new BadRequestException({
        label: 'Not On Sale',
        detail: `"${catalogName}" has no product on sale made of ${unlisted.map((id) => nameOf.get(id)).join(', ')} alone, so "${po.poNumber}" can't be priced. List one in the catalog first.`,
      });
    }
    const uncountable = lines.filter((line) => {
      const variant = listed.get(line.inventoryItemId);
      return variant !== undefined && !countableIn(openQuantityOf(line), variant);
    });
    if (uncountable.length > 0) {
      throw new BadRequestException({
        label: 'Not a Whole Sales Quantity',
        detail: `"${catalogName}" sells ${uncountable.map((line) => `${line.inventoryItemName} by ${listed.get(line.inventoryItemId)?.stockUnitsPerSalesUnit} at a time`).join(', ')}; order a quantity that can be counted in that.`,
      });
    }
    const sold = new Map<string, InternalSale>();
    const unpriced: string[] = [];
    for (const [inventoryItemId, variant] of listed) {
      const quoted = quotes.get(inventoryItemId);
      if (!quoted) continue;
      if (!quoted.price.priced) {
        unpriced.push(`${nameOf.get(inventoryItemId)} (${quoted.price.reason})`);
        continue;
      }
      sold.set(inventoryItemId, {
        variant,
        steps: quoted.price.steps,
        stockUnitPrice: stockUnitPriceOf(quoted.price.netValue, quoted.stock),
      });
    }
    if (unpriced.length > 0) {
      throw new BadRequestException({
        label: 'No Price',
        detail: `"${catalogName}" gives no price for ${unpriced.join(', ')}, so "${po.poNumber}" can't be priced.`,
      });
    }
    return sold;
  }

  // Asks the catalog of the sales area the supplying site supplies our other sites under what it charges the buying
  // company on a day for the stock given of each item — none for an item left out — each as the product on sale made
  // of that item alone, with the supplying site's valuation as the cost. Answers with the catalog's name, the product
  // each item is sold as, and each priced item's stock and price or why it has none; an item listed with stock above
  // zero that the scheme could not read is absent. Null when the area has no catalog; refuses a supplying site with no
  // internal supply sales area
  private async quoteFromCatalog(
    sites: InternalSupplySites,
    onDate: string,
    inventoryItemIds: string[],
    stockFor: (inventoryItemId: string, variant: ListedItemVariant) => Decimal | undefined,
  ): Promise<InternalQuote | null> {
    const { receivingSite, supplyingSite } = sites;
    const area = supplyingSite.internalSupply;
    if (!area) {
      throw new BadRequestException({
        label: 'Internal Supply Sales Area Needed',
        detail: `${supplyingSite.name} sells to our other sites through a sales area; set its internal supply sales area first.`,
      });
    }
    const partyId = await this.partiesService.requireLegalEntityPartyId(receivingSite.legalEntityId);
    const catalog = await this.catalogsService.findForChannel(area.salesOrganizationId, area.distributionChannelId);
    if (!catalog) return null;
    const listed = await this.pricingService.findListedForItems(catalog.id, inventoryItemIds);
    const stocks = new Map(
      [...listed].flatMap(([inventoryItemId, variant]) => {
        const stock = stockFor(inventoryItemId, variant);
        return stock?.gt(0) ? [[inventoryItemId, stock] as const] : [];
      }),
    );
    const prices = await this.pricingService.priceVariants({
      catalogId: catalog.id,
      partyId,
      siteId: supplyingSite.siteId,
      onDate,
      lines: [...stocks].flatMap(([inventoryItemId, stock]) => {
        const variant = listed.get(inventoryItemId);
        return variant
          ? [{ code: variant.code, quantity: stock.dividedBy(variant.stockUnitsPerSalesUnit).toNumber() }]
          : [];
      }),
      taxes: () => Promise.resolve(() => []),
      costs: async (stock) => {
        const values = await this.valuationService.findPrices(
          supplyingSite.siteId,
          stock.map((held) => held.inventoryItemId),
        );
        return ({ inventoryItemId, siteId }) =>
          siteId === supplyingSite.siteId ? values.get(inventoryItemId) : undefined;
      },
    });
    const quotes = new Map(
      [...stocks].flatMap(([inventoryItemId, stock]) => {
        const variant = listed.get(inventoryItemId);
        const listing = variant ? prices.listings.get(variant.code) : undefined;
        const price: PricedListing['price'] = listing
          ? listing.price
          : { priced: false, reason: 'not listed', steps: [] };
        return [[inventoryItemId, { stock, price }] as const];
      }),
    );
    return { catalogName: catalog.name, listed, quotes };
  }

  // What the catalog of the sales area a site supplies our other sites under has on sale of the items given, or why the
  // site sells nothing
  private async findListing(supplyingSite: SiteTaxContextDto, inventoryItemIds: string[]): Promise<InternalListing> {
    const area = supplyingSite.internalSupply;
    if (!area) return { refusal: noSalesArea(supplyingSite) };
    const catalog = await this.catalogsService.findForChannel(area.salesOrganizationId, area.distributionChannelId);
    if (!catalog) return { refusal: noCatalog(supplyingSite) };
    return {
      refusal: null,
      catalog,
      listed: await this.pricingService.findListedForItems(catalog.id, inventoryItemIds),
    };
  }

  // What a quote prices an item at as it is to be ordered, or why it does not
  private orderPricing(
    order: InternalOrderRequest,
    supplyingSite: SiteTaxContextDto,
    { catalogName, listed, quotes }: InternalQuote,
  ): InternalOrderPricing {
    const refused = (refusal: string): InternalOrderPricing => ({ kind: 'refused', refusal });
    if (order.currencyCode !== supplyingSite.currencyCode) {
      return refused(
        `Ordered in ${order.currencyCode}, but ${supplyingSite.name} sells in ${supplyingSite.currencyCode}`,
      );
    }
    const variant = listed.get(order.inventoryItemId);
    if (!variant) return refused(notOnSale(catalogName));
    if (!countableIn(order.stockQuantity, variant)) {
      return refused(`"${catalogName}" sells it by ${variant.stockUnitsPerSalesUnit} at a time`);
    }
    const quoted = quotes.get(order.inventoryItemId);
    if (!quoted) return refused(`No price in "${catalogName}"`);
    if (!quoted.price.priced) return refused(`No price in "${catalogName}": ${quoted.price.reason}`);
    return { kind: 'priced', stockUnitPrice: stockUnitPriceOf(quoted.price.netValue, quoted.stock) };
  }

  // Opens the delivery the supplying site sends a confirmed PO to it on, and sets its stock aside, in the caller's
  // transaction: one line per PO line in the item's stock unit, or in pieces when counted in them, to the receiving site, with what it moves and bills by —
  // both sites' registrations, the supplying site's address and fiscal year, and to another company the payment
  // term. Another company's PO also gets the order that holds what is sold, at the PO line's price per stock unit
  async placeDelivery(po: PurchaseOrderRow, sites: InternalSupplySites): Promise<OutboundDelivery> {
    const { receivingSite, supplyingSite } = sites;
    const partyId = await this.partiesService.requireLegalEntityPartyId(receivingSite.legalEntityId);
    const confirmed = await this.purchaseOrdersService.findDetailOrThrow(po.id);
    const lines = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([po.id]);
    const intercompany =
      receivingSite.legalEntityId === supplyingSite.legalEntityId
        ? null
        : { paymentTermId: await this.requireIntercompanyTerm(po, receivingSite.legalEntityId) };
    // The order of a sale to another company names what the catalog sells each item as, priced as it was readied
    const sold = intercompany ? await this.sellFromCatalog(po, lines, sites) : null;
    const pieceUnits = await this.uomConversionsService.findPieceUnits(
      _.uniq(lines.map((line) => line.inventoryItemId)),
    );
    const delivery = await this.siteWorkspacesService.runAtSite(supplyingSite, async () => {
      const carried = await this.deliveriesService.assertTransferable(
        _.uniq(lines.map((line) => line.inventoryItemId)),
        supplyingSite.siteId,
        po.poNumber,
      );
      if (intercompany && sold && supplyingSite.internalSupply) {
        const linesOfItem = _.countBy(lines, 'inventoryItemId');
        const order = await this.ordersService.createForPurchaseOrder(
          {
            purchaseOrderId: po.id,
            poNumber: po.poNumber,
            partyId,
            receivingSiteName: receivingSite.name,
            receivingAddress: receivingSite.address,
            currencyCode: po.currencyCode,
            salesOrganizationId: supplyingSite.internalSupply.salesOrganizationId,
            distributionChannelId: supplyingSite.internalSupply.distributionChannelId,
            lines: lines.flatMap((line) => {
              const sale = sold.get(line.inventoryItemId);
              return sale
                ? [
                    {
                      purchaseOrderItemId: line.id,
                      inventoryItemId: line.inventoryItemId,
                      quantity: salesQuantityOf(openQuantityOf(line), sale.variant).toNumber(),
                      unitPrice: BigInt(
                        new Decimal(line.primaryUomUnitPrice.toString())
                          .times(sale.variant.stockUnitsPerSalesUnit)
                          .toFixed(0, Decimal.ROUND_HALF_UP),
                      ),
                      stockUnitsPerSalesUnit: new Decimal(sale.variant.stockUnitsPerSalesUnit).toNumber(),
                      offeringId: sale.variant.offeringId,
                      offeringVariantId: sale.variant.offeringVariantId,
                      name: sale.variant.offeringName,
                      code: sale.variant.code,
                      // The steps are for all the PO orders of the item, so they are the line's only when it is alone
                      priceSteps: linesOfItem[line.inventoryItemId] === 1 ? sale.steps.map(freezeStep) : [],
                    },
                  ]
                : [];
            }),
          },
          supplyingSite.siteId,
        );
        await this.ordersService.recordB2bTerms({
          orderId: order.id,
          purchaseOrderNumber: po.poNumber,
          buyerSiteId: receivingSite.siteId,
          buyerLegalEntityId: receivingSite.legalEntityId,
          sellerRegistrationId: supplyingSite.registrationId,
          buyerRegistrationId: receivingSite.registrationId,
          sellerAddress: supplyingSite.address,
          fiscalYearStartMonth: supplyingSite.fiscalYearStartMonth,
          invoiceExpected: confirmed.invoiceExpected,
          paymentTermId: intercompany.paymentTermId,
        });
      }
      const opened = await this.deliveriesService.create({
        kind: intercompany ? OutboundDeliveryKindValues.INTERCOMPANY : OutboundDeliveryKindValues.TRANSFER,
        partyId,
        receivingSiteId: receivingSite.siteId,
        shipped: true,
        shipTo: { name: receivingSite.name, phone: null, address: receivingSite.address },
        onHold: false,
        holdReason: null,
        lines: lines.flatMap((line) => {
          const item = carried.get(line.inventoryItemId);
          const pieceUnit = pieceUnits.get(line.inventoryItemId);
          const quantity = pieceUnit ? openPiecesOf(line, pieceUnit) : openQuantityOf(line);
          return item && quantity > 0
            ? [
                {
                  source: 'purchaseOrder' as const,
                  purchaseOrderItemId: line.id,
                  inventoryItemId: line.inventoryItemId,
                  name: item.name,
                  code: item.sku,
                  quantity,
                  packUomId: pieceUnit ? pieceUnit.uomId : null,
                },
              ]
            : [];
        }),
        transferTerms: {
          buyerLegalEntityId: receivingSite.legalEntityId,
          sellerRegistrationId: supplyingSite.registrationId,
          buyerRegistrationId: receivingSite.registrationId,
          sellerAddress: supplyingSite.address,
          fiscalYearStartMonth: supplyingSite.fiscalYearStartMonth,
          invoiceExpected: confirmed.invoiceExpected,
          currencyCode: po.currencyCode,
          paymentTermId: intercompany ? intercompany.paymentTermId : null,
        },
      });
      await this.allocationsService.allocate(opened.id);
      return opened;
    });
    this.logger.log(`PO ${po.poNumber} opened delivery ${delivery.deliveryNumber} at ${supplyingSite.name}`);
    return delivery;
  }

  // Brings what the supplying site still sends for a PO to one of our sites to what the PO still orders — nothing once
  // it is cancelled — at that site, in the caller's transaction: the waiting delivery carrying its lines frees its stock,
  // follows and sets stock aside again; a delivery being packed refuses a change to what it carries; and another
  // company's order follows too. A PO to an outside supplier, or one with no delivery yet, changes nothing
  async followPurchaseOrder(purchaseOrderId: string): Promise<void> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(purchaseOrderId);
    if (po.supplyingSiteId === null || po.supplyingLegalEntityId === null) return;
    const lines = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([po.id]);
    const cancelled = po.status === PurchaseOrderStatusValues.CANCELLED;
    const dues = new Map(lines.map((line) => [line.id, cancelled ? 0 : openQuantityOf(line)]));
    await this.siteWorkspacesService.runAtSite(
      { siteId: po.supplyingSiteId, legalEntityId: po.supplyingLegalEntityId },
      async () => {
        const lineIds = lines.map((line) => line.id);
        const open = await this.deliveriesService.findOpenItemsOfPurchaseOrderItems(lineIds);
        const placed = await this.deliveriesService.findDeliveredOrOpenQuantities(lineIds);
        for (const [deliveryId, ofDelivery] of Object.entries(_.groupBy(open, (entry) => entry.delivery.id))) {
          const [{ delivery }] = ofDelivery;
          const quantities = new Map(
            ofDelivery.map(({ item }) => {
              const poLineId = item.purchaseOrderItemId ?? '';
              const shipped = new Decimal(placed.get(poLineId) ?? 0).minus(item.quantity);
              const line = lines.find((candidate) => candidate.id === poLineId);
              const due = dues.get(poLineId) ?? 0;
              const dueInUnit = item.packUomId !== null && line ? piecesOf(line, due) : new Decimal(due);
              return [item.id, Decimal.max(dueInUnit.minus(shipped), 0).toNumber()] as const;
            }),
          );
          const unchanged = ofDelivery.every(({ item }) => new Decimal(quantities.get(item.id) ?? 0).eq(item.quantity));
          if (unchanged) continue;
          await this.allocationsService.release(deliveryId);
          if (await this.deliveriesService.followQuantities(delivery, quantities)) {
            await this.allocationsService.allocate(deliveryId);
          }
        }
        const order = await this.ordersService.findB2bByPurchaseOrder(po.id);
        if (order) await this.ordersService.followPurchaseOrder(order, dues);
      },
    );
  }

  // Records on another company's orders what a delivery to them took, in the caller's transaction at the supplying site
  async recordIntercompanyGoodsIssue(
    delivery: OutboundDelivery,
    shortfalls: OutboundDeliveryShortfall[],
  ): Promise<void> {
    for (const purchaseOrderId of await this.deliveriesService.findPurchaseOrderIds(delivery.id)) {
      const order = await this.ordersService.findB2bByPurchaseOrder(purchaseOrderId);
      if (!order) continue;
      const items = await this.ordersService.findItemRows(order.id);
      const shipped = new Map(
        shortfalls.flatMap(({ item, shipped: quantity }) => {
          const line = items.find((orderLine) => orderLine.purchaseOrderItemId === item.purchaseOrderItemId);
          return line ? [[line.id, orderStockQuantityOf(item, quantity)] as const] : [];
        }),
      );
      await this.ordersService.applyGoodsIssue(
        order.id,
        await this.ordersService.salesQuantitiesOf(order.id, shipped),
        {
          cancelRest: false,
          handedToCustomer: false,
        },
      );
    }
  }

  // Opens the next delivery for what a delivery to another of our sites left behind as it went, on the same terms, and
  // sets its stock aside, in the caller's transaction at the supplying site
  async deliverRest(delivery: OutboundDelivery, shortfalls: OutboundDeliveryShortfall[]): Promise<void> {
    const rest = shortfalls.filter((entry) => entry.left > 0 && entry.item.purchaseOrderItemId !== null);
    if (rest.length === 0) return;
    const next = await this.reopen(
      delivery,
      rest.map(({ item, left }) => ({ ...item, quantity: left })),
    );
    this.logger.log(`Delivery ${delivery.deliveryNumber} left part behind; ${next.deliveryNumber} carries the rest`);
  }

  // Opens a delivery again for everything a delivery taken back carried, on the same terms, telling another company's
  // orders what came back, in the caller's transaction at the supplying site
  async deliverAgain(delivery: OutboundDelivery, items: OutboundDeliveryItemRow[]): Promise<void> {
    if (delivery.kind === OutboundDeliveryKindValues.INTERCOMPANY) {
      for (const purchaseOrderId of await this.deliveriesService.findPurchaseOrderIds(delivery.id)) {
        const order = await this.ordersService.findB2bByPurchaseOrder(purchaseOrderId);
        if (!order) continue;
        const orderItems = await this.ordersService.findItemRows(order.id);
        await this.ordersService.applyTakeBack(
          order.id,
          await this.ordersService.salesQuantitiesOf(
            order.id,
            new Map(
              items.flatMap((item) => {
                const line = orderItems.find((orderLine) => orderLine.purchaseOrderItemId === item.purchaseOrderItemId);
                return line ? [[line.id, orderStockQuantityOf(item, item.quantity)] as const] : [];
              }),
            ),
          ),
        );
      }
    }
    const next = await this.reopen(delivery, items);
    this.logger.log(`Delivery ${delivery.deliveryNumber} taken back; ${next.deliveryNumber} carries it again`);
  }

  // Refuses sites that are not the PO's own
  private assertSitesOf(po: PurchaseOrderRow, sites: InternalSupplySites): void {
    if (sites.receivingSite.siteId !== po.siteId || sites.supplyingSite.siteId !== po.supplyingSiteId) {
      throw new BadRequestException({
        label: 'Wrong Sites',
        detail: `The sites given aren't those of "${po.poNumber}".`,
      });
    }
  }

  // Refuses a sale to another of our companies the supplier is not enrolled in the buying legal entity for, across
  // countries, or between sites without a tax registration, which its invoice has to name
  private async assertIntercompany(po: PurchaseOrderRow, sites: InternalSupplySites): Promise<void> {
    await this.requireIntercompanyTerm(po, sites.receivingSite.legalEntityId);
    const refusal = this.intercompanyRefusal(sites);
    if (refusal) throw new BadRequestException(refusal);
  }

  // Why two sites can't trade when they are of different companies — across countries, or a site without the tax
  // registration its invoice has to name — or null when they can
  private intercompanyRefusal(sites: InternalSupplySites): { label: string; detail: string } | null {
    const { receivingSite, supplyingSite } = sites;
    if (receivingSite.legalEntityId === supplyingSite.legalEntityId) return null;
    if (receivingSite.countryCode !== supplyingSite.countryCode) {
      return {
        label: 'Another Country',
        detail: 'Stock moves between our companies within one country only; across borders it is an export.',
      };
    }
    if (!receivingSite.registrationId || !supplyingSite.registrationId) {
      return {
        label: 'Tax Registration Needed',
        detail: `A sale to another of our companies travels on a tax invoice naming both sites' registrations; register ${receivingSite.registrationId ? supplyingSite.name : receivingSite.name} first.`,
      };
    }
    return null;
  }

  // The payment term a PO to another of our companies carries, once that company takes the supplier's invoices
  private async requireIntercompanyTerm(po: PurchaseOrderRow, buyerLegalEntityId: string): Promise<string> {
    await this.supplierLeEnrollmentsService.assertSellsTo(po.supplierId, buyerLegalEntityId);
    if (po.paymentTermId !== null) return po.paymentTermId;
    throw new BadRequestException({
      label: 'No Payment Term',
      detail: `"${po.poNumber}" goes to another of our companies but carries no payment term; make the order again.`,
    });
  }

  // Opens a delivery to the same site on the same terms for the PO lines given, and sets its stock aside
  private async reopen(
    delivery: OutboundDelivery,
    items: Pick<
      OutboundDeliveryItem,
      'purchaseOrderItemId' | 'inventoryItemId' | 'name' | 'code' | 'quantity' | 'packUomId'
    >[],
  ): Promise<OutboundDelivery> {
    const {
      outboundDeliveryId: _deliveryId,
      organizationId: _organizationId,
      ...terms
    } = await this.deliveriesService.findTransferTermsOrThrow(delivery.id);
    const next = await this.deliveriesService.create({
      kind: delivery.kind,
      partyId: delivery.partyId,
      receivingSiteId: delivery.receivingSiteId,
      shipped: true,
      shipTo: { name: delivery.shipToName, phone: delivery.shipToPhone, address: delivery.shipToAddress },
      onHold: false,
      holdReason: null,
      lines: items.flatMap((item) =>
        item.purchaseOrderItemId !== null && item.inventoryItemId !== null
          ? [
              {
                source: 'purchaseOrder' as const,
                purchaseOrderItemId: item.purchaseOrderItemId,
                inventoryItemId: item.inventoryItemId,
                name: item.name,
                code: item.code,
                quantity: item.quantity,
                packUomId: item.packUomId,
              },
            ]
          : [],
      ),
      transferTerms: terms,
    });
    await this.allocationsService.allocate(next.id);
    return next;
  }
}
