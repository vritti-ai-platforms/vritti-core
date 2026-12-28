import { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import { piecesTogether } from '@domain/delivery-allocations/counted-stock';
import {
  DeliveryAllocationsDomainRepository,
  type ShippedStockRow,
} from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import {
  type IssuePrice,
  ItemValuationDomainService,
} from '@domain/inventory-item-sites/services/item-valuation.service';
import { LocationsDomainService } from '@domain/locations/services/locations.service';
import { orderStockQuantityOf } from '@domain/outbound-deliveries/delivery-line-quantities';
import type { OutboundDeliveryItemRow } from '@domain/outbound-deliveries/repositories/outbound-deliveries.repository';
import { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
import { PaymentTermRulesDomainService } from '@domain/payment-term-rules/services/payment-term-rules.service';
import { PaymentTermsDomainService } from '@domain/payment-terms/services/payment-terms.service';
import type { PurchaseOrderItemRow } from '@domain/purchase-order-items/repositories/purchase-order-items.repository';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import { TaxResolutionDomainService } from '@domain/tax-groups/services/tax-resolution.service';
import { Injectable, Logger } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { InternalServerErrorException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { CurrencyCode } from '@vritti/api-sdk/money';
import { formatISO } from 'date-fns';
import {
  CostSourceTypeValues,
  InventoryItemLedgerReferenceTypeValues,
  InventoryItemLedgerTypeValues,
  type InventoryTracking,
  InventoryTrackingValues,
  type OutboundDelivery,
  type OutboundDeliveryTransferTerms,
  UNIT_EXCHANGE_RATIO,
} from '@/db/schema';

// What one delivery line took: its PO line, the stock it took and that stock's value at what it moves at. A line that
// is invoiced moves at its PO line's price per stock unit; one that is not moves at the supplying site's valuation
// price, or each quant at its own cost (a null price) when the item is valued per batch there or was never valued
interface ShippedLine {
  deliveryItemId: string;
  purchaseOrderItemId: string;
  inventoryItemId: string;
  uomId: string;
  // What it took by the item's stock unit, and in pieces when counted in them
  stockQty: Decimal;
  pieces: number | null;
  // What that counts for on its PO line, in the stock unit: a piece counts as the order says whatever it weighs
  orderStockQty: Decimal;
  value: bigint;
  stockUnitPrice: bigint | null;
  rows: ShippedStockRow[];
}

// What a delivery to another of our sites does at that site as it leaves: the stock arrives there in transit on an
// inbound delivery of its POs, and between registrations or companies it is billed on both sides
@Injectable()
export class InternalShipmentsService {
  private readonly logger = new Logger(InternalShipmentsService.name);

  constructor(
    private readonly deliveriesService: OutboundDeliveriesDomainService,
    private readonly allocationsRepository: DeliveryAllocationsDomainRepository,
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
    private readonly taxResolutionService: TaxResolutionDomainService,
    private readonly itemValuationService: ItemValuationDomainService,
  ) {}

  // Moves what a delivery took to the other site, in the caller's transaction at the supplying site: each quant arrives
  // in that site's transit location keeping its lot and supplier — at its PO line's price when an invoice follows, at
  // what the supplying site values it at otherwise — on an inbound delivery of its POs numbered as this delivery; when an invoice follows, the supplying site raises its
  // customer invoice and the receiving legal entity books it as its supplier invoice, its PO lines priced as billed
  async ship(delivery: OutboundDelivery): Promise<void> {
    const { receivingSiteId, goodsIssuedAt } = delivery;
    if (receivingSiteId === null || goodsIssuedAt === null) {
      throw new InternalServerErrorException(
        `${delivery.deliveryNumber} is not an outbound delivery that left for one of our sites.`,
      );
    }
    const terms = await this.deliveriesService.findTransferTermsOrThrow(delivery.id);
    const items = await this.deliveriesService.findItemRows(delivery.id);
    const stock = await this.allocationsRepository.findShippedStock(delivery.id);
    const purchaseOrderIds = _.uniq(items.flatMap((item) => (item.purchaseOrderId ? [item.purchaseOrderId] : [])));
    const today = formatISO(goodsIssuedAt, { representation: 'date' });
    const buyer = { siteId: receivingSiteId, legalEntityId: terms.buyerLegalEntityId };
    // What is invoiced moves at what the buying site's PO agreed, read at that site before anything moves
    const agreed = terms.invoiceExpected
      ? await this.siteWorkspacesService.runAtSite(buyer, () =>
          this.purchaseOrderItemsService.findRowsByPurchaseOrderIds(purchaseOrderIds),
        )
      : [];
    // What is not invoiced moves at what the supplying site values it at
    const issuePrices = terms.invoiceExpected
      ? new Map<string, IssuePrice>()
      : await this.itemValuationService.findIssuePrices(
          delivery.siteId,
          stock.map((row) => row.inventoryItemId),
        );
    const lines = this.shippedLinesOf(items, stock, terms, agreed, issuePrices);
    if (lines.length === 0) return;

    const { pos, poLines } = await this.siteWorkspacesService.runAtSite(buyer, () =>
      this.receiveInTransit(delivery, purchaseOrderIds, lines, terms, today),
    );
    this.logger.log(`Delivery ${delivery.deliveryNumber} is on its way to ${pos.map((po) => po.poNumber).join(', ')}`);
    if (!terms.invoiceExpected) return;
    await this.bill(delivery, receivingSiteId, lines, terms, today, pos, poLines);
  }

  // Puts the shipped stock into the receiving site's transit location and announces it on an inbound delivery of the
  // PO, at the receiving site the transaction is in
  private async receiveInTransit(
    delivery: OutboundDelivery,
    purchaseOrderIds: string[],
    lines: ShippedLine[],
    terms: OutboundDeliveryTransferTerms,
    today: string,
  ): Promise<{ pos: PurchaseOrderRow[]; poLines: PurchaseOrderItemRow[] }> {
    const pos = await Promise.all(purchaseOrderIds.map((id) => this.purchaseOrdersService.findDetailOrThrow(id)));
    const [po] = pos;
    if (!po) throw new InternalServerErrorException(`${delivery.deliveryNumber} carries no PO line.`);
    const poLines = await this.purchaseOrderItemsService.findRowsByPurchaseOrderIds(purchaseOrderIds);
    const transitLocationId = await this.locationsService.findOrCreateTransit();
    const transitByLine = new Map<string, { transitQuantId: string; quantity: number; packQty: number | null }[]>();
    for (const line of lines) {
      const transits: { transitQuantId: string; quantity: number; packQty: number | null }[] = [];
      for (const row of line.rows) {
        const { quant } = await this.quantsService.createQuantScoped({
          inventoryItemId: row.inventoryItemId,
          locationId: transitLocationId,
          tracking: movedTracking(row.tracking),
          quantity: row.quantity,
          pieces: row.packQty === null ? undefined : row.packQty,
          unitCost: line.stockUnitPrice === null ? row.unitCost : line.stockUnitPrice,
          lotId: row.lotId,
          supplierId: row.supplierId,
          costCurrency: terms.currencyCode,
          sourceType: CostSourceTypeValues.STOCK_TRANSFER,
          sourceId: delivery.id,
        });
        transits.push({ transitQuantId: quant.id, quantity: row.quantity, packQty: row.packQty });
      }
      transitByLine.set(line.purchaseOrderItemId, transits);
      await this.ledgerService.createEntry({
        inventoryItemId: line.inventoryItemId,
        type: InventoryItemLedgerTypeValues.TRANSFER_IN,
        quantity: line.stockQty.toNumber(),
        packQty: line.pieces,
        referenceType: InventoryItemLedgerReferenceTypeValues.STOCK_TRANSFER,
        referenceId: delivery.id,
        notes: `Delivery ${delivery.deliveryNumber}, in transit`,
      });
    }

    const inbound = await this.inboundDeliveriesService.createShipped({
      supplierId: po.supplierId,
      siteId: po.siteId,
      expectedDeliveryDate: today,
      supplierDeliveryNoteNumber: delivery.deliveryNumber,
      supplierDeliveryNoteDate: today,
      outboundDeliveryId: delivery.id,
    });
    const created = await this.inboundDeliveryLinesService.addForPurchase(
      inbound,
      lines.map((line) => {
        const poLine = this.poLineOf(poLines, line.purchaseOrderItemId);
        return {
          purchaseOrderItemId: line.purchaseOrderItemId,
          quantity: line.orderStockQty
            .times(poLine.uomQty)
            .dividedBy(poLine.primaryUomQty)
            .toDecimalPlaces(3, Decimal.ROUND_HALF_UP)
            .toNumber(),
          primaryUomQty: line.orderStockQty.toNumber(),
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
    return { pos, poLines };
  }

  // Raises the supplying site's customer invoice for the delivery, then books it at the receiving legal entity as its
  // supplier invoice — owed under the term to another company, nothing owed within one — moving the PO lines' invoiced
  // counters and prices to what was billed
  private async bill(
    delivery: OutboundDelivery,
    receivingSiteId: string,
    lines: ShippedLine[],
    terms: OutboundDeliveryTransferTerms,
    today: string,
    pos: PurchaseOrderRow[],
    poLines: PurchaseOrderItemRow[],
  ): Promise<void> {
    const { sellerRegistrationId, buyerRegistrationId } = terms;
    if (sellerRegistrationId === null || buyerRegistrationId === null) {
      throw new InternalServerErrorException(
        `${delivery.deliveryNumber} expects an invoice without both registrations.`,
      );
    }
    const [po] = pos;
    if (!po) throw new InternalServerErrorException(`${delivery.deliveryNumber} carries no PO line.`);
    const payment = terms.paymentTermId === null ? null : await this.paymentOf(terms.paymentTermId, today);
    const currencyCode = terms.currencyCode as CurrencyCode;
    const invoice = await this.customerBillingService.createForB2bDelivery(
      {
        siteId: delivery.siteId,
        legalEntityId: delivery.legalEntityId,
        partyId: this.partyOf(delivery),
        outboundDeliveryId: delivery.id,
        buyerSiteId: receivingSiteId,
        buyerLegalEntityId: terms.buyerLegalEntityId,
        sellerRegistrationId,
        buyerRegistrationId,
        invoiceDate: today,
        fiscalYearStartMonth: terms.fiscalYearStartMonth,
        currencyCode,
        // Stock between our sites is ordered in the supplying site's own currency
        exchangeRate: UNIT_EXCHANGE_RATIO,
        sellerAddress: terms.sellerAddress,
        buyerAddress: delivery.shipToAddress,
        createdBy: null,
        payment,
        lines: lines.map((line) => ({
          outboundDeliveryItemId: line.deliveryItemId,
          inventoryItemId: line.inventoryItemId,
          uomId: line.uomId,
          unitQty: line.stockQty.toString(),
          stockQty: line.stockQty.toString(),
          taxableValue: line.value,
        })),
      },
      (taxes) => this.taxResolutionService.resolve(taxes),
    );
    const billedByItem = new Map(invoice.lines.map((billed) => [billed.outboundDeliveryItemId, billed]));

    await this.siteWorkspacesService.runAtSite(
      { siteId: receivingSiteId, legalEntityId: terms.buyerLegalEntityId },
      async () => {
        const billing = await this.supplierBillingService.createIntercompany({
          siteId: receivingSiteId,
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
            const billed = billedByItem.get(line.deliveryItemId);
            if (!billed) return [];
            return [
              {
                purchaseOrderItemId: line.purchaseOrderItemId,
                inventoryItemId: line.inventoryItemId,
                uomId: line.uomId,
                primaryQty: line.stockQty.toString(),
                orderPrimaryQty: line.orderStockQty.toString(),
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
              const billed = billedByItem.get(line.deliveryItemId);
              return billed ? [[line.purchaseOrderItemId, billed.unitPrice] as const] : [];
            }),
          ),
        );
        for (const each of pos) await this.purchaseOrdersService.syncTotalAmount(each.id);
        await this.purchaseOrdersService.syncProgress(pos.map((each) => each.id));
        await this.supplierBillingHoldsService.sync(billing.id, terms.currencyCode);
      },
    );
    this.logger.log(`Delivery ${delivery.deliveryNumber} billed as ${invoice.invoiceNumber}`);
  }

  // Groups what the delivery took by line, each line valued at the transfer price of every quant it took
  private shippedLinesOf(
    items: OutboundDeliveryItemRow[],
    stock: ShippedStockRow[],
    terms: Pick<OutboundDeliveryTransferTerms, 'invoiceExpected'>,
    agreed: PurchaseOrderItemRow[],
    issuePrices: Map<string, IssuePrice>,
  ): ShippedLine[] {
    return Object.entries(_.groupBy(stock, 'deliveryItemId')).flatMap(([deliveryItemId, rows]) => {
      const item = items.find((candidate) => candidate.id === deliveryItemId);
      if (!item?.purchaseOrderItemId) return [];
      const { purchaseOrderItemId } = item;
      const [first] = rows;
      const issuePrice = issuePrices.get(first.inventoryItemId);
      const stockUnitPrice = terms.invoiceExpected
        ? this.poLineOf(agreed, purchaseOrderItemId).primaryUomUnitPrice
        : issuePrice?.per === 'item'
          ? issuePrice.price
          : null;
      const stockQty = rows.reduce((sum, row) => sum.plus(row.quantity), new Decimal(0));
      const pieces = piecesTogether(rows);
      const value = rows.reduce(
        (sum, row) =>
          sum.plus(
            new Decimal(row.quantity).times((stockUnitPrice === null ? row.unitCost : stockUnitPrice).toString()),
          ),
        new Decimal(0),
      );
      return [
        {
          deliveryItemId,
          purchaseOrderItemId,
          inventoryItemId: first.inventoryItemId,
          uomId: first.uomId,
          stockQty,
          pieces,
          orderStockQty: new Decimal(orderStockQuantityOf(item, pieces === null ? stockQty : pieces)),
          value: BigInt(value.toDecimalPlaces(0, Decimal.ROUND_HALF_UP).toFixed(0)),
          stockUnitPrice,
          rows,
        },
      ];
    });
  }

  // The PO line a delivery line ships for
  private poLineOf(poLines: PurchaseOrderItemRow[], purchaseOrderItemId: string): PurchaseOrderItemRow {
    const poLine = poLines.find((line) => line.id === purchaseOrderItemId);
    if (!poLine) throw new InternalServerErrorException(`PO line ${purchaseOrderItemId} not found.`);
    return poLine;
  }

  // The buying legal entity's party a delivery goes to
  private partyOf(delivery: OutboundDelivery): string {
    if (delivery.partyId === null) throw new InternalServerErrorException(`${delivery.deliveryNumber} names no party.`);
    return delivery.partyId;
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

// The tracking stock moves to another site by: lot by lot, or by quantity — transfers take no serial-tracked items
export function movedTracking(
  tracking: InventoryTracking,
): typeof InventoryTrackingValues.QUANTITY | typeof InventoryTrackingValues.LOT {
  return tracking === InventoryTrackingValues.LOT ? InventoryTrackingValues.LOT : InventoryTrackingValues.QUANTITY;
}
