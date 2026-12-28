import type { CreatedSalesCreditNote } from '@domain/customer-billing/dto/request/create-sales-credit-note.dto';
import { CustomerBillingDomainService } from '@domain/customer-billing/services/customer-billing.service';
import { SalesCreditNotesDomainService } from '@domain/customer-billing/services/sales-credit-notes.service';
import { piecesTogether, type StockAmount } from '@domain/delivery-allocations/counted-stock';
import {
  DeliveryAllocationsDomainRepository,
  type ShippedStockRow,
} from '@domain/delivery-allocations/repositories/delivery-allocations.repository';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { InventoryItemLedgerDomainService } from '@domain/inventory-item-ledger/services/inventory-item-ledger.service';
import { InventoryItemQuantsDomainRepository } from '@domain/inventory-item-quants/repositories/inventory-item-quants.repository';
import { InventoryItemQuantsDomainService } from '@domain/inventory-item-quants/services/inventory-item-quants.service';
import { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import { valueAt } from '@domain/inventory-item-sites/services/valuation-math';
import { orderStockQuantityOf } from '@domain/outbound-deliveries/delivery-line-quantities';
import type { OutboundDeliveryItemRow } from '@domain/outbound-deliveries/repositories/outbound-deliveries.repository';
import { OutboundDeliveriesDomainService } from '@domain/outbound-deliveries/services/outbound-deliveries.service';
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
  CostSourceTypeValues,
  type CustomerBilling,
  CustomerBillingLineTypeValues,
  InventoryItemLedgerReferenceTypeValues,
  InventoryItemLedgerTypeValues,
  InventoryTrackingValues,
  type OutboundDelivery,
  OutboundDeliveryKindValues,
  type OutboundDeliveryTransferTerms,
} from '@/db/schema';
import { movedTracking } from './internal-shipments.service';
import { InternalSupplyService } from './internal-supply.service';

export interface OutboundDeliveryTakeBack {
  deliveryId: string;
  // Where at the supplying site the stock goes back to
  returnLocationId: string;
}

// Takes a delivery to another of our sites back after it left, while the receiving site has not started receiving it:
// its stock comes back into the supplying site at the cost it left at, the receiving site's stock in transit and inbound
// delivery go, both invoices are credited in full, and what it carried waits on the next delivery
@Injectable()
export class OutboundDeliveryReversalsService {
  private readonly logger = new Logger(OutboundDeliveryReversalsService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly deliveriesService: OutboundDeliveriesDomainService,
    private readonly allocationsRepository: DeliveryAllocationsDomainRepository,
    private readonly internalSupplyService: InternalSupplyService,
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
    private readonly itemValuationService: ItemValuationDomainService,
  ) {}

  // Takes the delivery back in one transaction, at the supplying site the request is in
  async reverse(input: OutboundDeliveryTakeBack, userId: string, leCurrencyCode: string): Promise<SuccessResponseDto> {
    const delivery = await this.database.runInTransaction(async () => {
      const taken = await this.deliveriesService.findReversibleOrThrow(input.deliveryId);
      if (taken.kind === OutboundDeliveryKindValues.SALE || taken.receivingSiteId === null) {
        throw new BadRequestException({
          label: 'Not a Transfer',
          detail: `${taken.deliveryNumber} went to a customer; take it back as a return.`,
        });
      }
      const terms = await this.deliveriesService.findTransferTermsOrThrow(taken.id);
      const stock = await this.allocationsRepository.findShippedStock(taken.id);
      const items = await this.deliveriesService.findItemRows(taken.id);
      const purchaseOrderIds = _.uniq(items.flatMap((item) => (item.purchaseOrderId ? [item.purchaseOrderId] : [])));
      const today = formatISO(new Date(), { representation: 'date' });

      const invoice = terms.invoiceExpected
        ? await this.customerBillingService.requireInvoiceOfDelivery(taken.id)
        : null;
      const creditNote = invoice ? await this.creditInFull(invoice, terms, today, userId) : null;
      await this.siteWorkspacesService.runAtSite(
        { siteId: taken.receivingSiteId, legalEntityId: terms.buyerLegalEntityId },
        () => this.undoAtReceivingSite(taken, invoice, creditNote, items, purchaseOrderIds, today, userId),
      );

      await this.returnStock(taken, stock, input.returnLocationId, leCurrencyCode);
      await this.deliveriesService.markReversed(taken);
      await this.internalSupplyService.deliverAgain(taken, items);
      return taken;
    });
    this.logger.log(`site.outboundDeliveries.reverse — ${delivery.deliveryNumber} taken back`);
    return { success: true, message: `Outbound delivery ${delivery.deliveryNumber} taken back.` };
  }

  // The supplying site credits the delivery's invoice in full, numbered in its legal entity's fiscal year
  private async creditInFull(
    invoice: CustomerBilling,
    terms: OutboundDeliveryTransferTerms,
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
    delivery: OutboundDelivery,
    invoice: CustomerBilling | null,
    creditNote: CreatedSalesCreditNote | null,
    items: OutboundDeliveryItemRow[],
    purchaseOrderIds: string[],
    today: string,
    userId: string,
  ): Promise<void> {
    const inbound = await this.inboundDeliveriesService.findDetailByOutboundDeliveryOrThrow(delivery.id);
    await this.inboundDeliveriesService.cancelShipped(inbound);
    const carried = await this.inboundDeliveryLinesService.findDeliveryLineQuants(inbound.id);
    const leftByItem = new Map<string, StockAmount[]>();
    for (const row of carried) {
      const quant = await this.quantsRepository.findQuantForUpdate(row.transitQuantId);
      if (!quant || new Decimal(quant.quantity).lte(0)) continue;
      await this.quantsService.adjustQuantScoped(quant.id, {
        tracking: quant.lotId === null ? InventoryTrackingValues.QUANTITY : InventoryTrackingValues.LOT,
        delta: -quant.quantity,
        pieces: quant.packQty === null ? undefined : -quant.packQty,
      });
      leftByItem.set(quant.inventoryItemId, [...(leftByItem.get(quant.inventoryItemId) ?? []), quant]);
    }
    for (const [inventoryItemId, left] of leftByItem) {
      const pieces = piecesTogether(left);
      await this.ledgerService.createEntry({
        inventoryItemId,
        type: InventoryItemLedgerTypeValues.TRANSFER_IN,
        quantity: Decimal.sum(0, ...left.map((amount) => amount.quantity))
          .negated()
          .toNumber(),
        packQty: pieces === null ? null : -pieces,
        referenceType: InventoryItemLedgerReferenceTypeValues.STOCK_TRANSFER,
        referenceId: delivery.id,
        notes: `Delivery ${delivery.deliveryNumber} taken back by its shipping site`,
      });
    }

    if (invoice && creditNote) await this.creditCopy(invoice, creditNote, items, today, userId);
    await this.purchaseOrdersService.syncProgress(purchaseOrderIds);
  }

  // Books the supplying site's credit note against the receiving legal entity's copy of the invoice, whose invoiced
  // counters, holds and payment status follow
  private async creditCopy(
    invoice: CustomerBilling,
    creditNote: CreatedSalesCreditNote,
    items: OutboundDeliveryItemRow[],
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
    const deliveryItemOf = new Map(invoiceLines.map((line) => [line.id, line.outboundDeliveryItemId]));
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
        const item = items.find((candidate) => candidate.id === deliveryItemOf.get(line.correctsLineId));
        if (!item?.purchaseOrderItemId) return [];
        return [
          {
            purchaseOrderItemId: item.purchaseOrderItemId,
            inventoryItemId: line.inventoryItemId,
            uomId: line.uomId,
            primaryQty: line.stockQty,
            orderPrimaryQty: new Decimal(
              item.packUomId === null ? line.stockQty : orderStockQuantityOf(item, item.quantity),
            ).toString(),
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
    delivery: OutboundDelivery,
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
        pieces: row.packQty === null ? undefined : row.packQty,
        unitCost: row.unitCost,
        lotId: row.lotId,
        supplierId: row.supplierId,
        costCurrency: leCurrencyCode,
        sourceType: CostSourceTypeValues.STOCK_TRANSFER,
        sourceId: delivery.id,
      });
    }
    for (const [inventoryItemId, rows] of Object.entries(_.groupBy(stock, 'inventoryItemId'))) {
      const quantity = Decimal.sum(0, ...rows.map((row) => row.quantity));
      const value = await this.itemValuationService.applyReturn(
        {
          inventoryItemId,
          siteId: delivery.siteId,
          sourceType: CostSourceTypeValues.OUTBOUND_DELIVERY,
          sourceId: delivery.id,
        },
        quantity,
        rows.reduce((sum, row) => sum + valueAt(row.quantity, row.unitCost), 0n),
      );
      await this.ledgerService.createEntry({
        inventoryItemId,
        type: InventoryItemLedgerTypeValues.ORDER_CANCEL,
        quantity: quantity.toNumber(),
        packQty: piecesTogether(rows),
        value,
        referenceType: InventoryItemLedgerReferenceTypeValues.STOCK_TRANSFER,
        referenceId: delivery.id,
        notes: `Delivery ${delivery.deliveryNumber} taken back`,
      });
    }
  }
}
