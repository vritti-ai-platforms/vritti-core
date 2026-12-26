import { freezeStep, type PricedStep } from '@domain/catalogs/pricing/price-engine';
import { CatalogPricingDomainService, type ListedItemVariant } from '@domain/catalogs/services/catalog-pricing.service';
import { CatalogsDomainService } from '@domain/catalogs/services/catalogs.service';
import { DeliveryAllocationsDomainService } from '@domain/delivery-allocations/services/delivery-allocations.service';
import { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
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
import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import {
  type OutboundDelivery,
  type OutboundDeliveryItem,
  OutboundDeliveryKindValues,
  PurchaseOrderStatusValues,
} from '@/db/schema';

// What a PO line still orders, in its item's stock unit
function openQuantityOf(line: PurchaseOrderItemRow): number {
  return new Decimal(line.primaryUomQty).minus(line.cancelledPrimaryQty).toNumber();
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
  ) {}

  // Readies a PO to one of our sites for confirming, in the caller's transaction: the sites given are the PO's, a sale to
  // another of our companies needs the supplier enrolled in the buying legal entity, one country and both sites
  // registered, and whenever an invoice follows — another company, or another tax registration of the same one — each
  // line is priced by the catalog of the sales area the supplying site supplies our other sites under. Returns whether
  // an invoice follows
  async prepare(
    po: PurchaseOrderRow,
    lines: PurchaseOrderItemRow[],
    sites: InternalSupplySites,
  ): Promise<{ invoiceExpected: boolean }> {
    const { receivingSite, supplyingSite } = sites;
    if (receivingSite.siteId !== po.siteId || supplyingSite.siteId !== po.supplyingSiteId) {
      throw new BadRequestException({
        label: 'Wrong Sites',
        detail: `The sites given aren't those of "${po.poNumber}".`,
      });
    }
    if (lines.length === 0) {
      throw new BadRequestException({ label: 'Nothing Ordered', detail: `Add items to "${po.poNumber}" first.` });
    }
    const otherCompany = receivingSite.legalEntityId !== supplyingSite.legalEntityId;
    if (otherCompany) await this.assertIntercompany(po, sites);
    const invoiceExpected = otherCompany || receivingSite.registrationId !== supplyingSite.registrationId;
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
          return item ? [[line.id, item.stockUnitPrice] as const] : [];
        }),
      ),
    );
    await this.purchaseOrdersService.syncTotalAmount(po.id);
    return { invoiceExpected };
  }

  // Prices what a PO orders from the supplying site as that site's company sells it to our other sites: each stock
  // item as the product its sales area's catalog has on sale that is made of that item alone, for the stock the PO
  // still orders of it, by the catalog's pricing scheme with the buying company as the customer and the supplying
  // site's valuation as the cost. Tax is not part of the price; it comes on the invoice. Refuses a supplying site
  // with no internal supply sales area, an item the catalog has no such product on sale for, and a line the scheme
  // gives no price
  private async sellFromCatalog(
    po: PurchaseOrderRow,
    lines: PurchaseOrderItemRow[],
    sites: InternalSupplySites,
  ): Promise<Map<string, InternalSale>> {
    const { receivingSite, supplyingSite } = sites;
    const area = supplyingSite.internalSupply;
    if (!area) {
      throw new BadRequestException({
        label: 'Internal Supply Sales Area Needed',
        detail: `${supplyingSite.name} sells to our other sites through a sales area; set its internal supply sales area first.`,
      });
    }
    const partyId = await this.partiesService.requireLegalEntityPartyId(receivingSite.legalEntityId);
    const stockOf = new Map<string, Decimal>();
    for (const line of lines) {
      const ordered = stockOf.get(line.inventoryItemId);
      stockOf.set(line.inventoryItemId, new Decimal(openQuantityOf(line)).plus(ordered ? ordered : 0));
    }
    const nameOf = new Map(lines.map((line) => [line.inventoryItemId, line.inventoryItemName]));

    return this.siteWorkspacesService.runAtSalesOrganization(
      { salesOrganizationId: area.salesOrganizationId, legalEntityId: supplyingSite.legalEntityId },
      async () => {
        const catalog = await this.catalogsService.requireForChannel(
          area.salesOrganizationId,
          area.distributionChannelId,
        );
        const listed = await this.pricingService.findListedForItems(catalog.id, [...stockOf.keys()]);
        const unlisted = [...stockOf.keys()].filter((inventoryItemId) => !listed.has(inventoryItemId));
        if (unlisted.length > 0) {
          throw new BadRequestException({
            label: 'Not On Sale',
            detail: `"${catalog.name}" has no product on sale made of ${unlisted.map((id) => nameOf.get(id)).join(', ')} alone, so "${po.poNumber}" can't be priced. List one in the catalog first.`,
          });
        }
        const prices = await this.pricingService.priceVariants({
          catalogId: catalog.id,
          partyId,
          siteId: supplyingSite.siteId,
          onDate: po.orderDate,
          lines: [...listed].flatMap(([inventoryItemId, variant]) => {
            const stock = stockOf.get(inventoryItemId);
            return stock
              ? [{ code: variant.code, quantity: stock.dividedBy(variant.stockUnitsPerSalesUnit).toNumber() }]
              : [];
          }),
          taxes: () => Promise.resolve(() => []),
          costs: async (stock) => {
            const values = await this.siteWorkspacesService.runAtSite(supplyingSite, () =>
              this.valuationService.findPrices(
                supplyingSite.siteId,
                stock.map((held) => held.inventoryItemId),
              ),
            );
            return ({ inventoryItemId, siteId }) =>
              siteId === supplyingSite.siteId ? values.get(inventoryItemId) : undefined;
          },
        });

        const sold = new Map<string, InternalSale>();
        const unpriced: string[] = [];
        for (const [inventoryItemId, variant] of listed) {
          const stock = stockOf.get(inventoryItemId);
          const listing = prices.listings.get(variant.code);
          if (!stock || stock.lte(0)) continue;
          if (!listing || !listing.price.priced) {
            unpriced.push(
              `${nameOf.get(inventoryItemId)} (${listing && !listing.price.priced ? listing.price.reason : 'not listed'})`,
            );
            continue;
          }
          sold.set(inventoryItemId, {
            variant,
            steps: listing.price.steps,
            stockUnitPrice: BigInt(
              new Decimal(listing.price.netValue.toString())
                .dividedBy(stock)
                .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
                .toFixed(0),
            ),
          });
        }
        if (unpriced.length > 0) {
          throw new BadRequestException({
            label: 'No Price',
            detail: `"${catalog.name}" gives no price for ${unpriced.join(', ')}, so "${po.poNumber}" can't be priced.`,
          });
        }
        return sold;
      },
    );
  }

  // Opens the delivery the supplying site sends a confirmed PO to it on, and sets its stock aside, in the caller's
  // transaction: one line per PO line in the item's stock unit, to the receiving site, with what it moves and bills by —
  // both sites' registrations, the supplying site's address and fiscal year, and to another company the markup and
  // payment term. Another company's PO also gets the order that holds what is sold, at the PO line's price per stock unit
  async placeDelivery(po: PurchaseOrderRow, sites: InternalSupplySites): Promise<OutboundDelivery> {
    const { receivingSite, supplyingSite } = sites;
    const partyId = await this.partiesService.requireLegalEntityPartyId(receivingSite.legalEntityId);
    const confirmed = await this.purchaseOrdersService.findDetailOrThrow(po.id);
    const lines = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([po.id]);
    const intercompany =
      receivingSite.legalEntityId === supplyingSite.legalEntityId
        ? null
        : await this.supplierLeEnrollmentsService.requireIntercompanyTerms(po.supplierId, receivingSite.legalEntityId);
    // The order of a sale to another company names what the catalog sells each item as, priced as it was readied
    const sold = intercompany ? await this.sellFromCatalog(po, lines, sites) : null;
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
                      quantity: openQuantityOf(line),
                      unitPrice: line.primaryUomUnitPrice,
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
          transferMarkupPercent: intercompany.transferMarkupPercent,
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
          const quantity = openQuantityOf(line);
          return item && quantity > 0
            ? [
                {
                  source: 'purchaseOrder' as const,
                  purchaseOrderItemId: line.id,
                  inventoryItemId: line.inventoryItemId,
                  name: item.name,
                  code: item.sku,
                  quantity,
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
          transferMarkupPercent: intercompany ? intercompany.transferMarkupPercent : null,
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
              return [item.id, Decimal.max(new Decimal(dues.get(poLineId) ?? 0).minus(shipped), 0).toNumber()] as const;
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
          return line ? [[line.id, quantity] as const] : [];
        }),
      );
      await this.ordersService.applyGoodsIssue(order.id, shipped, { cancelRest: false, handedToCustomer: false });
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
          new Map(
            items.flatMap((item) => {
              const line = orderItems.find((orderLine) => orderLine.purchaseOrderItemId === item.purchaseOrderItemId);
              return line ? [[line.id, item.quantity] as const] : [];
            }),
          ),
        );
      }
    }
    const next = await this.reopen(delivery, items);
    this.logger.log(`Delivery ${delivery.deliveryNumber} taken back; ${next.deliveryNumber} carries it again`);
  }

  // Refuses a sale to another of our companies the supplier is not enrolled in the buying legal entity for, across
  // countries, or between sites without a tax registration, which its invoice has to name
  private async assertIntercompany(po: PurchaseOrderRow, sites: InternalSupplySites): Promise<void> {
    const { receivingSite, supplyingSite } = sites;
    await this.supplierLeEnrollmentsService.requireIntercompanyTerms(po.supplierId, receivingSite.legalEntityId);
    if (receivingSite.countryCode !== supplyingSite.countryCode) {
      throw new BadRequestException({
        label: 'Another Country',
        detail: 'Stock moves between our companies within one country only; across borders it is an export.',
      });
    }
    if (!receivingSite.registrationId || !supplyingSite.registrationId) {
      throw new BadRequestException({
        label: 'Tax Registration Needed',
        detail: `A sale to another of our companies travels on a tax invoice naming both sites' registrations; register ${receivingSite.registrationId ? supplyingSite.name : receivingSite.name} first.`,
      });
    }
  }

  // Opens a delivery to the same site on the same terms for the PO lines given, and sets its stock aside
  private async reopen(
    delivery: OutboundDelivery,
    items: Pick<OutboundDeliveryItem, 'purchaseOrderItemId' | 'inventoryItemId' | 'name' | 'code' | 'quantity'>[],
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
