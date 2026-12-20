import { DeliveryAllocationsDomainService } from '@domain/delivery-allocations/services/delivery-allocations.service';
import { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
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
import { pluralize } from '@vritti/api-sdk/pluralize';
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
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly siteWorkspacesService: SiteWorkspacesDomainService,
  ) {}

  // Readies a PO to one of our sites for confirming, in the caller's transaction: the sites given are the PO's, a sale to
  // another of our companies needs the supplier enrolled in the buying legal entity, one country and both sites
  // registered, and whenever an invoice follows — another company, or another tax registration of the same one — each
  // line is priced at what its item's stock costs at the supplying site, marked up to another company, as an estimate
  // its billing replaces. Returns whether an invoice follows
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
    const markupPercent = otherCompany ? await this.intercompanyMarkupOf(po, sites) : '0';
    const invoiceExpected = otherCompany || receivingSite.registrationId !== supplyingSite.registrationId;
    if (!invoiceExpected) return { invoiceExpected };

    if (po.currencyCode !== supplyingSite.currencyCode) {
      throw new BadRequestException({
        label: 'Other Currency',
        detail: `"${po.poNumber}" is in ${po.currencyCode}; the supplying site keeps its stock in ${supplyingSite.currencyCode}.`,
      });
    }
    const costs = await this.siteWorkspacesService.runAtSite(supplyingSite, () =>
      this.stockUnitCostsAtSite(_.uniq(lines.map((line) => line.inventoryItemId))),
    );
    const unpriced = lines.filter((line) => !costs.has(line.inventoryItemId));
    if (unpriced.length > 0) {
      throw new BadRequestException({
        label: 'No Stock to Price',
        detail: `${supplyingSite.name} holds none of ${pluralize('item', unpriced.length, true)} on "${po.poNumber}" (${unpriced.map((line) => line.inventoryItemName).join(', ')}), so ${unpriced.length === 1 ? 'it' : 'they'} can't be priced.`,
      });
    }
    const factor = new Decimal(markupPercent).dividedBy(100).plus(1);
    const prices = new Map(
      lines.flatMap((line) => {
        const cost = costs.get(line.inventoryItemId);
        if (cost === undefined) return [];
        const price = new Decimal(cost).times(factor).toDecimalPlaces(0, Decimal.ROUND_HALF_UP);
        return [[line.id, BigInt(price.toFixed(0))] as const];
      }),
    );
    await this.purchaseOrderItemsService.setEstimatedPrices(lines, prices);
    await this.purchaseOrdersService.syncTotalAmount(po.id);
    return { invoiceExpected };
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
    const delivery = await this.siteWorkspacesService.runAtSite(supplyingSite, async () => {
      const carried = await this.deliveriesService.assertTransferable(
        _.uniq(lines.map((line) => line.inventoryItemId)),
        supplyingSite.siteId,
        po.poNumber,
      );
      if (intercompany) {
        const order = await this.ordersService.createForPurchaseOrder(
          {
            purchaseOrderId: po.id,
            poNumber: po.poNumber,
            partyId,
            receivingSiteName: receivingSite.name,
            receivingAddress: receivingSite.address,
            currencyCode: po.currencyCode,
            lines: lines.map((line) => ({
              purchaseOrderItemId: line.id,
              inventoryItemId: line.inventoryItemId,
              quantity: openQuantityOf(line),
              unitPrice: line.primaryUomUnitPrice,
            })),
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

  // The markup the supplier sells to the buying company at, refusing a sale across countries or between sites without a
  // tax registration, which its invoice has to name
  private async intercompanyMarkupOf(po: PurchaseOrderRow, sites: InternalSupplySites): Promise<string> {
    const { receivingSite, supplyingSite } = sites;
    const terms = await this.supplierLeEnrollmentsService.requireIntercompanyTerms(
      po.supplierId,
      receivingSite.legalEntityId,
    );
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
    return terms.transferMarkupPercent;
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

  // What each item's stock at the site the transaction is in costs per stock unit, weighed by quantity across its quants
  // free to pick; an item with none is left out
  private async stockUnitCostsAtSite(inventoryItemIds: string[]): Promise<Map<string, string>> {
    const quants = await this.quantsRepository.findPickQuants(inventoryItemIds);
    const costs = new Map<string, string>();
    for (const [inventoryItemId, ofItem] of Object.entries(_.groupBy(quants, 'inventoryItemId'))) {
      const quantity = ofItem.reduce((sum, quant) => sum.plus(quant.quantity), new Decimal(0));
      if (quantity.lte(0)) continue;
      const value = ofItem.reduce(
        (sum, quant) => sum.plus(new Decimal(quant.quantity).times(quant.unitCost.toString())),
        new Decimal(0),
      );
      costs.set(inventoryItemId, value.dividedBy(quantity).toString());
    }
    return costs;
  }
}
