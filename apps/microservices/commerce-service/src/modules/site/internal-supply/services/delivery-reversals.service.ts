import type { CreatedSalesCreditNote } from '@domain/customer-billing/dto/request/create-sales-credit-note.dto';
import { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import { SalesCreditNotesDomainService } from '@domain/customer-billing/services/sales-credit-notes.service';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { OrderAllocationsDomainService } from '@domain/order-allocations/services/order-allocations.service';
import { OrderDeliveriesDomainService } from '@domain/order-deliveries/services/order-deliveries.service';
import type { ShippedStockRow } from '@domain/orders/repositories/orders.repository';
import { OrdersDomainService } from '@domain/orders/services/orders.service';
import { PurchaseOrderItemsDomainService } from '@domain/purchase-order-items/services/purchase-order-items.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import { SupplierBillingHoldsDomainService } from '@domain/supplier-billing/services/supplier-billing-holds.service';
import { SupplierBillingPaymentsDomainService } from '@domain/supplier-billing/services/supplier-billing-payments.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import Decimal from '@vritti/api-sdk/decimal';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { formatISO } from 'date-fns';
import {
  type B2bOrderTerms,
  CostSourceTypeValues,
  type CustomerBilling,
  CustomerBillingLineTypeValues,
  InventoryItemLedgerReferenceTypeValues,
  InventoryItemLedgerTypeValues,
  InventoryTrackingValues,
  type Order,
  type OrderDelivery,
  OrderTypeValues,
} from '@/db/schema';
import { movedTracking } from './internal-shipments.service';

export interface DeliveryTakeBack {
  orderId: string;
  orderDeliveryId: string;
  // Where at the supplying site the stock goes back to
  returnLocationId: string;
}

// Takes a B2B delivery back after it left, while the receiving site has not started receiving it: its stock comes back
// into the supplying site at the cost it left at, the receiving site's stock in transit and inbound delivery go, both
// invoices are credited in full, and the order waits to ship it again
@Injectable()
export class DeliveryReversalsService {
  private readonly logger = new Logger(DeliveryReversalsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly ordersService: OrdersDomainService,
    private readonly deliveriesService: OrderDeliveriesDomainService,
    private readonly allocationsService: OrderAllocationsDomainService,
    private readonly quantsService: InventoryItemQuantsDomainService,
    private readonly quantsRepository: InventoryItemQuantsDomainRepository,
    private readonly ledgerService: InventoryItemLedgerDomainService,
    private readonly inboundDeliveriesService: InboundDeliveriesDomainService,
    private readonly inboundDeliveryLinesService: InboundDeliveryLinesDomainService,
    private readonly customerBillingService: CustomerBillingDomainService,
    private readonly creditNotesService: SalesCreditNotesDomainService,
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly purchaseOrderItemsService: PurchaseOrderItemsDomainService,
    private readonly supplierBillingService: SupplierBillingDomainService,
    private readonly supplierBillingHoldsService: SupplierBillingHoldsDomainService,
    private readonly supplierBillingPaymentsService: SupplierBillingPaymentsDomainService,
    private readonly siteWorkspacesService: SiteWorkspacesDomainService,
  ) {}

  // Takes the delivery back in one transaction, at the supplying site the request is in
  async reverse(input: DeliveryTakeBack, userId: string, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const delivery = await this.database.runInTransaction(async () => {
      const order = await this.ordersService.findRowOrThrow(input.orderId);
      if (order.type !== OrderTypeValues.B2B) {
        throw new BadRequestException({
          label: 'Not a Transfer',
          detail: `${order.orderNumber} went to a customer; take it back as a return.`,
        });
      }
      const taken = await this.deliveriesService.findReversibleOrThrow(order.id, input.orderDeliveryId);
      const terms = await this.ordersService.findB2bTermsOrThrow(order.id);
      const stock = await this.ordersService.findShippedStock(taken.id);
      const items = await this.ordersService.findItemRows(order.id);
      const orderLineOf = new Map(
        items.flatMap((item) => (item.purchaseOrderItemId ? [[item.id, item.purchaseOrderItemId]] : [])),
      );
      const today = formatISO(new Date(), { representation: 'date' });

      const invoice = terms.invoiceExpected
        ? await this.customerBillingService.requireInvoiceOfDelivery(taken.id)
        : null;
      const creditNote = invoice ? await this.creditInFull(invoice, terms, today, userId) : null;
      await this.siteWorkspacesService.runAtSite(
        { siteId: terms.buyerSiteId, legalEntityId: terms.buyerLegalEntityId },
        () => this.undoAtReceivingSite(order, taken, invoice, creditNote, orderLineOf, today, userId),
      );

      await this.returnStock(order, taken, stock, input.returnLocationId, leCurrencyCode);
      const takenBack = new Map(
        Object.entries(_.groupBy(stock, 'orderItemId')).map(([orderItemId, rows]) => [
          orderItemId,
          rows.reduce((sum, row) => sum.plus(row.quantity), new Decimal(0)).toNumber(),
        ]),
      );
      const waits = await this.ordersService.reopenTakenBack(order, takenBack);
      await this.deliveriesService.markReversed(taken);
      if (waits) await this.allocationsService.allocate(order.id);
      return taken;
    });
    this.logger.log(`site.orders.deliveries.reverse — ${delivery.deliveryNumber} taken back`);
    return { success: true, message: `Delivery ${delivery.deliveryNumber} taken back.` };
  }

  // The supplying site credits the delivery's invoice in full, numbered in its legal entity's fiscal year
  private async creditInFull(
    invoice: CustomerBilling,
    terms: B2bOrderTerms,
    creditDate: string,
    userId: string,
  ): Promise<CreatedSalesCreditNote> {
    const lines = await this.customerBillingService.findLines(invoice.id);
    return this.creditNotesService.create({
      correctsInvoiceId: invoice.id,
      creditDate,
      fiscalYearStartMonth: terms.fiscalYearStartMonth,
      createdBy: userId,
      lines: lines.flatMap((line) =>
        line.lineType === CustomerBillingLineTypeValues.ITEM && line.stockQty !== null
          ? [{ correctsLineId: line.id, stockQty: line.stockQty, taxableValue: line.taxableValue }]
          : [],
      ),
    });
  }

  // At the receiving site: refused once it drafted or posted a receipt of the delivery; otherwise its stock in transit
  // leaves, its inbound delivery is cancelled and its copy of the invoice is credited like the original
  private async undoAtReceivingSite(
    order: Order,
    delivery: OrderDelivery,
    invoice: CustomerBilling | null,
    creditNote: CreatedSalesCreditNote | null,
    orderLineOf: Map<string, string>,
    today: string,
    userId: string,
  ): Promise<void> {
    const inbound = await this.inboundDeliveriesService.findDetailByOrderDeliveryOrThrow(delivery.id);
    await this.inboundDeliveriesService.cancelShipped(inbound);
    const carried = await this.inboundDeliveryLinesService.findDeliveryLineQuants(inbound.id);
    const leftByItem = new Map<string, Decimal>();
    for (const row of carried) {
      const quant = await this.quantsRepository.findQuantForUpdate(row.transitQuantId);
      if (!quant || new Decimal(quant.quantity).lte(0)) continue;
      await this.quantsService.adjustQuantScoped(quant.id, {
        tracking: quant.lotId === null ? InventoryTrackingValues.QUANTITY : InventoryTrackingValues.LOT,
        delta: -quant.quantity,
      });
      leftByItem.set(
        quant.inventoryItemId,
        (leftByItem.get(quant.inventoryItemId) ?? new Decimal(0)).plus(quant.quantity),
      );
    }
    for (const [inventoryItemId, quantity] of leftByItem) {
      await this.ledgerService.createEntry({
        inventoryItemId,
        type: InventoryItemLedgerTypeValues.TRANSFER_IN,
        quantity: quantity.negated().toNumber(),
        referenceType: InventoryItemLedgerReferenceTypeValues.STOCK_TRANSFER,
        referenceId: delivery.id,
        notes: `Delivery ${delivery.deliveryNumber} of ${order.orderNumber} taken back by its shipping site`,
      });
    }

    if (invoice && creditNote) await this.creditCopy(invoice, creditNote, orderLineOf, today, userId);
    if (order.purchaseOrderId) await this.purchaseOrdersService.syncProgress([order.purchaseOrderId]);
  }

  // Books the supplying site's credit note against the receiving legal entity's copy of the invoice, whose invoiced
  // counters, holds and payment status follow
  private async creditCopy(
    invoice: CustomerBilling,
    creditNote: CreatedSalesCreditNote,
    orderLineOf: Map<string, string>,
    today: string,
    userId: string,
  ): Promise<void> {
    const billing = await this.supplierBillingService.findIntercompanyByCustomerBilling(invoice.id);
    if (!billing) {
      throw new ConflictException({
        label: 'Invoice Not Booked',
        detail: `${invoice.invoiceNumber} has no copy at the receiving company to credit.`,
      });
    }
    const invoiceLines = await this.customerBillingService.findLines(invoice.id);
    const orderItemOf = new Map(invoiceLines.map((line) => [line.id, line.orderItemId]));
    const credit = await this.supplierBillingService.createIntercompanyCreditNote({
      correctsBillingId: billing.id,
      customerBillingId: creditNote.id,
      documentNumber: creditNote.invoiceNumber,
      documentDate: today,
      subtotal: creditNote.subtotal,
      taxAmount: creditNote.taxAmount,
      totalAmount: creditNote.totalAmount,
      postedBy: userId,
      lines: creditNote.lines.flatMap((line) => {
        const orderItemId = orderItemOf.get(line.correctsLineId);
        const purchaseOrderItemId = orderItemId ? orderLineOf.get(orderItemId) : undefined;
        if (!purchaseOrderItemId) return [];
        return [
          {
            purchaseOrderItemId,
            inventoryItemId: line.inventoryItemId,
            uomId: line.uomId,
            primaryQty: line.stockQty,
            unitPrice: line.unitPrice,
            taxAmount: line.taxAmount,
            lineTotal: line.taxableValue + line.taxAmount,
          },
        ];
      }),
    });
    await this.purchaseOrderItemsService.applyInvoicing(
      await this.supplierBillingService.findInvoicingMoves(credit.id),
      'reverse',
    );
    await this.supplierBillingHoldsService.sync(billing.id, billing.currencyCode);
    await this.supplierBillingPaymentsService.refreshPaymentStatus(billing.id);
  }

  // Puts what the delivery took back into stock at the supplying site, in the location named, each quant keeping its
  // lot, supplier and the cost it left at
  private async returnStock(
    order: Order,
    delivery: OrderDelivery,
    stock: ShippedStockRow[],
    returnLocationId: string,
    leCurrencyCode: string,
  ): Promise<void> {
    for (const row of stock) {
      await this.quantsService.createQuantScoped({
        inventoryItemId: row.inventoryItemId,
        locationId: returnLocationId,
        tracking: movedTracking(row.tracking),
        quantity: row.quantity,
        unitCost: row.unitCost,
        lotId: row.lotId,
        supplierId: row.supplierId,
        costCurrency: leCurrencyCode,
        sourceType: CostSourceTypeValues.STOCK_TRANSFER,
        sourceId: delivery.id,
      });
    }
    for (const [inventoryItemId, rows] of Object.entries(_.groupBy(stock, 'inventoryItemId'))) {
      await this.ledgerService.createEntry({
        inventoryItemId,
        type: InventoryItemLedgerTypeValues.ORDER_CANCEL,
        quantity: rows.reduce((sum, row) => sum.plus(row.quantity), new Decimal(0)).toNumber(),
        referenceType: InventoryItemLedgerReferenceTypeValues.ORDER,
        referenceId: order.id,
        notes: `Delivery ${delivery.deliveryNumber} of ${order.orderNumber} taken back`,
      });
    }
  }
}
