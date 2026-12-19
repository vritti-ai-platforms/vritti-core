import { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { LocationsDomainService } from '@domain/locations/services/locations.service';
import type { ShippedStockRow } from '@domain/orders/repositories/orders.repository';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { PaymentTermRulesDomainService } from '@domain/payment-term-rules/services/payment-term-rules.service';
import { PaymentTermsDomainService } from '@domain/payment-terms/services/payment-terms.service';
import type { PurchaseOrderItemRow } from '@domain/purchase-order-items/repositories/purchase-order-items.repository';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { InternalServerErrorException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { CurrencyCode } from '@vritti/api-sdk/money';
import { formatISO } from 'date-fns';
import {
  type B2bOrderTerms,
  CostSourceTypeValues,
  InventoryItemLedgerReferenceTypeValues,
  InventoryItemLedgerTypeValues,
  type InventoryTracking,
  InventoryTrackingValues,
  type Order,
  type OrderDelivery,
} from '@/db/schema';

// What one order line took on a delivery: its PO line, the stock it took and that stock's value at the transfer price
interface ShippedLine {
  orderItemId: string;
  purchaseOrderItemId: string;
  inventoryItemId: string;
  uomId: string;
  stockQty: Decimal;
  value: bigint;
  rows: ShippedStockRow[];
}

// What a B2B delivery leaving the supplying site does at the other site: the stock arrives there in transit on an
// inbound delivery of its PO, and between registrations or companies it is billed on both sides
@Injectable()
export class InternalShipmentsService {
  private readonly logger = new Logger(InternalShipmentsService.name);

  constructor(
    private readonly ordersService: OrdersDomainService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly quantsService: InventoryItemQuantsDomainService,
    private readonly ledgerService: InventoryItemLedgerDomainService,
    private readonly locationsService: LocationsDomainService,
    private readonly inboundDeliveriesService: InboundDeliveriesDomainService,
    private readonly inboundDeliveryLinesService: InboundDeliveryLinesDomainService,
    private readonly customerBillingService: CustomerBillingDomainService,
    private readonly supplierBillingService: SupplierBillingDomainService,
    private readonly supplierBillingHoldsService: SupplierBillingHoldsDomainService,
    private readonly paymentTermsService: PaymentTermsDomainService,
    private readonly paymentTermRulesService: PaymentTermRulesDomainService,
    private readonly siteWorkspacesService: SiteWorkspacesDomainService,
  ) {}

  // Moves what a B2B delivery took to the other site, in the caller's transaction at the supplying site: each quant
  // arrives in that site's transit location keeping its lot and supplier, at its cost — marked up to another company —
  // on an inbound delivery of the PO numbered as this delivery; when an invoice follows, the supplying site raises its
  // customer invoice and the receiving legal entity books it as its supplier invoice, its PO lines priced as billed
  async ship(order: Order, delivery: OrderDelivery): Promise<void> {
    const { purchaseOrderId } = order;
    if (purchaseOrderId === null) throw new InternalServerErrorException(`${order.orderNumber} is not a B2B order.`);
    const terms = await this.ordersService.findB2bTermsOrThrow(order.id);
    const items = await this.ordersService.findItemRows(order.id);
    const stock = await this.ordersService.findShippedStock(delivery.id);
    const lines = this.shippedLinesOf(items, stock, terms);
    if (lines.length === 0) return;
    const today = formatISO(delivery.handedOverAt, { representation: 'date' });
    const buyer = { siteId: terms.buyerSiteId, legalEntityId: terms.buyerLegalEntityId };

    const { po, poLines } = await this.siteWorkspacesService.runAtSite(buyer, () =>
      this.receiveInTransit(order, delivery, purchaseOrderId, lines, terms, today),
    );
    this.logger.log(`Delivery ${delivery.deliveryNumber} of ${order.orderNumber} is on its way to ${po.poNumber}`);
    if (!terms.invoiceExpected) return;
    await this.bill(order, delivery, lines, terms, today, po, poLines);
  }

  // Puts the shipped stock into the receiving site's transit location and announces it on an inbound delivery of the
  // PO, at the receiving site the transaction is in
  private async receiveInTransit(
    order: Order,
    delivery: OrderDelivery,
    purchaseOrderId: string,
    lines: ShippedLine[],
    terms: B2bOrderTerms,
    today: string,
  ): Promise<{ po: PurchaseOrderRow; poLines: PurchaseOrderItemRow[] }> {
    const po = await this.purchaseOrdersService.findDetailOrThrow(purchaseOrderId);
    const poLines = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds([po.id]);
    const transitLocationId = await this.locationsService.findOrCreateTransit();
    const transitByLine = new Map<string, { transitQuantId: string; quantity: number }[]>();
    for (const line of lines) {
      const transits: { transitQuantId: string; quantity: number }[] = [];
      for (const row of line.rows) {
        const { quant } = await this.quantsService.createQuantScoped({
          inventoryItemId: row.inventoryItemId,
          locationId: transitLocationId,
          tracking: movedTracking(row.tracking),
          quantity: row.quantity,
          unitCost: transferPriceOf(row, terms),
          lotId: row.lotId,
          supplierId: row.supplierId,
          costCurrency: order.currencyCode,
          sourceType: CostSourceTypeValues.STOCK_TRANSFER,
          sourceId: delivery.id,
        });
        transits.push({ transitQuantId: quant.id, quantity: row.quantity });
      }
      transitByLine.set(line.purchaseOrderItemId, transits);
      await this.ledgerService.createEntry({
        inventoryItemId: line.inventoryItemId,
        type: InventoryItemLedgerTypeValues.TRANSFER_IN,
        quantity: line.stockQty.toNumber(),
        referenceType: InventoryItemLedgerReferenceTypeValues.STOCK_TRANSFER,
        referenceId: delivery.id,
        notes: `Delivery ${delivery.deliveryNumber} of ${order.orderNumber}, in transit`,
      });
    }

    const inbound = await this.inboundDeliveriesService.createShipped({
      supplierId: po.supplierId,
      siteId: po.siteId,
      expectedDeliveryDate: today,
      supplierDeliveryNoteNumber: delivery.deliveryNumber,
      supplierDeliveryNoteDate: today,
      orderDeliveryId: delivery.id,
    });
    const created = await this.inboundDeliveryLinesService.addForPurchase(
      inbound,
      lines.map((line) => {
        const poLine = this.poLineOf(poLines, line.purchaseOrderItemId);
        return {
          purchaseOrderItemId: line.purchaseOrderItemId,
          quantity: line.stockQty
            .times(poLine.uomQty)
            .dividedBy(poLine.primaryUomQty)
            .toDecimalPlaces(3, Decimal.ROUND_HALF_UP)
            .toNumber(),
          primaryUomQty: line.stockQty.toNumber(),
        };
      }),
    );
    await this.inboundDeliveryLinesService.addLineQuants(
      created.flatMap((inboundLine) =>
        (transitByLine.get(inboundLine.purchaseOrderItemId) ?? []).map((transit) => ({
          inboundDeliveryLineId: inboundLine.id,
          ...transit,
        })),
      ),
    );
    return { po, poLines };
  }

  // Raises the supplying site's customer invoice for the delivery, then books it at the receiving legal entity as its
  // supplier invoice — owed under the term to another company, nothing owed within one — moving the PO lines' invoiced
  // counters and prices to what was billed
  private async bill(
    order: Order,
    delivery: OrderDelivery,
    lines: ShippedLine[],
    terms: B2bOrderTerms,
    today: string,
    po: PurchaseOrderRow,
    poLines: PurchaseOrderItemRow[],
  ): Promise<void> {
    const { sellerRegistrationId, buyerRegistrationId } = terms;
    if (sellerRegistrationId === null || buyerRegistrationId === null) {
      throw new InternalServerErrorException(`${order.orderNumber} expects an invoice without both registrations.`);
    }
    const payment = terms.paymentTermId === null ? null : await this.paymentOf(terms.paymentTermId, today);
    const currencyCode = order.currencyCode as CurrencyCode;
    const invoice = await this.customerBillingService.createForB2bDelivery({
      siteId: order.siteId,
      legalEntityId: order.legalEntityId,
      partyId: this.partyOf(order),
      orderId: order.id,
      orderDeliveryId: delivery.id,
      buyerSiteId: terms.buyerSiteId,
      buyerLegalEntityId: terms.buyerLegalEntityId,
      sellerRegistrationId,
      buyerRegistrationId,
      invoiceDate: today,
      fiscalYearStartMonth: terms.fiscalYearStartMonth,
      currencyCode,
      sellerAddress: terms.sellerAddress,
      buyerAddress: order.shipmentAddress,
      createdBy: null,
      payment,
      lines: lines.map((line) => ({
        orderItemId: line.orderItemId,
        inventoryItemId: line.inventoryItemId,
        uomId: line.uomId,
        unitQty: line.stockQty.toString(),
        stockQty: line.stockQty.toString(),
        taxableValue: line.value,
      })),
    });
    const billedByOrderItem = new Map(invoice.lines.map((billed) => [billed.orderItemId, billed]));

    await this.siteWorkspacesService.runAtSite(
      { siteId: terms.buyerSiteId, legalEntityId: terms.buyerLegalEntityId },
      async () => {
        const billing = await this.supplierBillingService.createIntercompany({
          siteId: terms.buyerSiteId,
          legalEntityId: terms.buyerLegalEntityId,
          supplierId: po.supplierId,
          customerBillingId: invoice.id,
          partyTaxRegistrationId: sellerRegistrationId,
          documentNumber: invoice.invoiceNumber,
          documentDate: today,
          currencyCode,
          payment,
          subtotal: invoice.subtotal,
          taxAmount: invoice.taxAmount,
          totalAmount: invoice.totalAmount,
          postedBy: null,
          lines: lines.flatMap((line) => {
            const billed = billedByOrderItem.get(line.orderItemId);
            if (!billed) return [];
            return [
              {
                purchaseOrderItemId: line.purchaseOrderItemId,
                inventoryItemId: line.inventoryItemId,
                uomId: line.uomId,
                primaryQty: line.stockQty.toString(),
                unitPrice: billed.unitPrice,
                taxAmount: billed.taxAmount,
                lineTotal: billed.taxableValue + billed.taxAmount,
              },
            ];
          }),
        });
        const moves = await this.supplierBillingService.findInvoicingMoves(billing.id);
        await this.purchaseOrderItemsService.applyInvoicing(moves, 'apply');
        await this.purchaseOrderItemsService.setBilledPrices(
          poLines,
          new Map(
            lines.flatMap((line) => {
              const billed = billedByOrderItem.get(line.orderItemId);
              return billed ? [[line.purchaseOrderItemId, billed.unitPrice] as const] : [];
            }),
          ),
        );
        await this.purchaseOrdersService.syncTotalAmount(po.id);
        await this.purchaseOrdersService.syncProgress([po.id]);
        await this.supplierBillingHoldsService.sync(billing.id, order.currencyCode);
      },
    );
    this.logger.log(`Delivery ${delivery.deliveryNumber} billed as ${invoice.invoiceNumber}`);
  }

  // Groups what the delivery took by order line, each line valued at the transfer price of every quant it took
  private shippedLinesOf(
    items: { id: string; purchaseOrderItemId: string | null }[],
    stock: ShippedStockRow[],
    terms: B2bOrderTerms,
  ): ShippedLine[] {
    return Object.entries(_.groupBy(stock, 'orderItemId')).flatMap(([orderItemId, rows]) => {
      const purchaseOrderItemId = items.find((item) => item.id === orderItemId)?.purchaseOrderItemId;
      if (!purchaseOrderItemId) return [];
      const [first] = rows;
      const value = rows.reduce(
        (sum, row) => sum.plus(new Decimal(row.quantity).times(transferPriceOf(row, terms).toString())),
        new Decimal(0),
      );
      return [
        {
          orderItemId,
          purchaseOrderItemId,
          inventoryItemId: first.inventoryItemId,
          uomId: first.uomId,
          stockQty: rows.reduce((sum, row) => sum.plus(row.quantity), new Decimal(0)),
          value: BigInt(value.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0)),
          rows,
        },
      ];
    });
  }

  // The PO line an order line ships for
  private poLineOf(poLines: PurchaseOrderItemRow[], purchaseOrderItemId: string): PurchaseOrderItemRow {
    const poLine = poLines.find((line) => line.id === purchaseOrderItemId);
    if (!poLine) throw new InternalServerErrorException(`PO line ${purchaseOrderItemId} not found.`);
    return poLine;
  }

  // The buying legal entity's party a B2B order is placed for
  private partyOf(order: Order): string {
    if (order.partyId === null) throw new InternalServerErrorException(`${order.orderNumber} names no party.`);
    return order.partyId;
  }

  // The term a sale to another company is owed under and the day it falls due from the invoice date
  private async paymentOf(
    paymentTermId: string,
    invoiceDate: string,
  ): Promise<{ paymentTermId: string; dueDate: string }> {
    const term = await this.paymentTermsService.findByIdOrThrow(paymentTermId);
    return { paymentTermId: term.id, dueDate: await this.paymentTermRulesService.findFinalDueDate(term, invoiceDate) };
  }
}

// What a quant is worth at the other site per stock unit: its cost, marked up to another company, to a minor unit
function transferPriceOf(
  row: Pick<ShippedStockRow, 'unitCost'>,
  terms: Pick<B2bOrderTerms, 'transferMarkupPercent'>,
): bigint {
  if (terms.transferMarkupPercent === null) return row.unitCost;
  return BigInt(
    new Decimal(row.unitCost.toString())
      .times(new Decimal(terms.transferMarkupPercent).dividedBy(100).plus(1))
      .toDecimalPlaces(0, Decimal.ROUND_HALF_UP)
      .toFixed(0),
  );
}

// The tracking stock moves to another site by: lot by lot, or by quantity — B2B orders take no serial-tracked items
export function movedTracking(
  tracking: InventoryTracking,
): typeof InventoryTrackingValues.QUANTITY | typeof InventoryTrackingValues.LOT {
  return tracking === InventoryTrackingValues.LOT ? InventoryTrackingValues.LOT : InventoryTrackingValues.QUANTITY;
}
