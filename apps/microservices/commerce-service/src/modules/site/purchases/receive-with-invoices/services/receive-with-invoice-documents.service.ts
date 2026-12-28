import { GoodsReceiptLinesDomainService } from '@domain/goods-receipt-lines/services/goods-receipt-lines.service';
import { GoodsReceiptLotsDomainService } from '@domain/goods-receipt-lots/services/goods-receipt-lots.service';
import type { GoodsReceiptRow } from '@domain/goods-receipts/repositories/goods-receipts.repository';
import { GoodsReceiptItemsDomainService } from '@domain/goods-receipts/services/goods-receipt-items.service';
import { GoodsReceiptsDomainService } from '@domain/goods-receipts/services/goods-receipts.service';
import { InboundDeliveriesDomainService } from '@domain/inbound-deliveries/services/inbound-deliveries.service';
import { InboundDeliveryLinesDomainService } from '@domain/inbound-deliveries/services/inbound-delivery-lines.service';
import { PurchaseOrdersDomainService } from '@domain/purchase-orders/services/purchase-orders.service';
import type {
  ReceiveWithInvoiceDto,
  ReceiveWithInvoiceLineDto,
} from '@domain/purchases/dto/request/receive-with-invoice.dto';
import type { SupplierBillingRow } from '@domain/supplier-billing/repositories/supplier-billing.repository';
import type { SupplierBillingLineRow } from '@domain/supplier-billing/repositories/supplier-billing-lines.repository';
import { SupplierBillingDomainService } from '@domain/supplier-billing/services/supplier-billing.service';
import {
  type InvoiceForLines,
  type PreparedSupplierBillingLine,
  SupplierBillingLinesDomainService,
} from '@domain/supplier-billing/services/supplier-billing-lines.service';
import type { MeasuredBatchDto } from '@domain/uom-conversions/dto/entity/measured-batch.dto';
import { Injectable } from '@nestjs/common';
import Decimal from '@vritti/api-sdk/decimal';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import _ from '@vritti/api-sdk/lodash';
import type { CurrencyAmountDto } from '@vritti/api-sdk/money';
import {
  GoodsReceiptStatusValues,
  InboundDeliverySourceValues,
  type InventoryTracking,
  SupplierBillingLineTypeValues,
} from '@/db/schema';
import {
  type DirectOrder,
  PurchaseOrderingService,
} from '@/modules/site/purchase-ordering/services/purchase-ordering.service';

export interface ReceiveWithInvoiceLot {
  lotNumber: string;
  expiryDate: string;
  manufacturingDate: string | null;
  mrp: CurrencyAmountDto | null;
}

export interface ReceiveWithInvoiceLinePlan {
  line: ReceiveWithInvoiceLineDto;
  allocationId: string | null;
  purchaseOrderItemId: string | null;
  inventoryItemId: string;
  uomId: string;
  tracking: InventoryTracking;
  primaryPerUnit: Decimal;
  locationId: string;
  lot: ReceiveWithInvoiceLot | null;
  // What its batch was measured at, for an item whose size varies by batch, and its pieces when counted in them
  size: MeasuredBatchDto | null;
  pieces: number | null;
}

export interface ReceiveWithInvoicePlan {
  siteId: string;
  supplierId: string;
  directs: DirectOrder[];
  lines: ReceiveWithInvoiceLinePlan[];
}

export interface ReceiveWithInvoiceDocuments {
  lines: SupplierBillingLineRow[];
  receipts: GoodsReceiptRow[];
  purchaseOrderIds: string[];
}

@Injectable()
export class ReceiveWithInvoiceDocumentsService {
  constructor(
    private readonly purchaseOrdersService: PurchaseOrdersDomainService,
    private readonly deliveriesService: InboundDeliveriesDomainService,
    private readonly deliveryLinesService: InboundDeliveryLinesDomainService,
    private readonly goodsReceiptsService: GoodsReceiptsDomainService,
    private readonly goodsReceiptItemsService: GoodsReceiptItemsDomainService,
    private readonly lotsService: GoodsReceiptLotsDomainService,
    private readonly receiptLinesService: GoodsReceiptLinesDomainService,
    private readonly invoicesService: SupplierBillingDomainService,
    private readonly invoiceLinesService: SupplierBillingLinesDomainService,
    private readonly orderingService: PurchaseOrderingService,
  ) {}

  // Drafts what an invoice receives, in the caller's transaction: one confirmed PO per purchasing group in the invoice's
  // currency at its prices for the direct purchases' allocations it receives, a delivery created behind the invoice with one line per PO line, a
  // draft receipt of it with one lot (or item line) per invoice line at its location, and the invoice line invoicing each
  async build(
    invoice: InvoiceForLines,
    receiveWithInvoice: ReceiveWithInvoiceDto,
    plan: ReceiveWithInvoicePlan,
    leCurrencyCode: string,
  ): Promise<string> {
    const lineByAllocation = new Map<string, string>();
    for (const direct of plan.directs) {
      for (const [allocationId, lineId] of (await this.orderingService.createDirectOrder(direct)).lineByAllocation) {
        lineByAllocation.set(allocationId, lineId);
      }
    }
    const lines = plan.lines.map((planned) => ({
      ...planned,
      purchaseOrderItemId: planned.purchaseOrderItemId ?? this.orderLineOf(planned, lineByAllocation),
    }));
    const linesByOrderLine = _.groupBy(lines, 'purchaseOrderItemId');

    const delivery = await this.deliveriesService.createBehindReceipt(
      {
        supplierId: plan.supplierId,
        siteId: plan.siteId,
        expectedDeliveryDate: this.orderingService.dateOf(receiveWithInvoice.receivedDate),
        supplierDeliveryNoteNumber: receiveWithInvoice.supplierDeliveryNoteNumber,
      },
      InboundDeliverySourceValues.SUPPLIER_BILLING,
    );
    const deliveryLines = await this.deliveryLinesService.addForPurchase(
      delivery,
      Object.entries(linesByOrderLine).map(([purchaseOrderItemId, planned]) => ({
        purchaseOrderItemId,
        quantity: this.receivedQtyOf(planned),
        primaryUomQty: this.receivedPrimaryQtyOf(planned),
      })),
    );
    const receipt = await this.goodsReceiptsService.createDraft({
      supplierId: plan.supplierId,
      inboundDeliveryId: delivery.id,
      siteId: plan.siteId,
      legalEntityId: delivery.legalEntityId,
      receivedDate: receiveWithInvoice.receivedDate,
      notes: receiveWithInvoice.notes,
      lines: deliveryLines.map((deliveryLine) => {
        const [first] = linesByOrderLine[deliveryLine.purchaseOrderItemId];
        return {
          purchaseOrderItemId: deliveryLine.purchaseOrderItemId,
          inboundDeliveryLineId: deliveryLine.id,
          inventoryItemId: first.inventoryItemId,
          uomId: first.uomId,
          receivedQty: deliveryLine.quantity,
          receivedPrimaryQty: deliveryLine.primaryUomQty,
        };
      }),
    });
    await this.receiveLines(invoice, receipt.data.id, lines, leCurrencyCode);
    return receipt.data.id;
  }

  // Loads what an invoice created: its invoice lines, the receipts they invoice, oldest first, and the POs of their lines
  async findDocuments(supplierBillingId: string): Promise<ReceiveWithInvoiceDocuments> {
    const lines = await this.invoiceLinesService.findByInvoice(supplierBillingId);
    const receiptIds = _.uniq(lines.flatMap((line) => (line.goodsReceiptId ? [line.goodsReceiptId] : [])));
    const receipts = await this.goodsReceiptsService.findDetailsOrThrow(receiptIds);
    const purchaseOrderIds = await this.purchaseOrdersService.findIdsOfLines(
      lines.flatMap((line) => (line.purchaseOrderItemId ? [line.purchaseOrderItemId] : [])),
    );
    return { lines, receipts, purchaseOrderIds };
  }

  // Removes what a draft invoice created, in the caller's transaction: its invoice lines (the invoice too unless it is
  // kept), its draft receipts, the deliveries created behind them and the direct purchases' POs it drafted once nothing
  // else names them
  async remove(
    invoice: SupplierBillingRow,
    documents: ReceiveWithInvoiceDocuments,
    keepInvoice: boolean,
  ): Promise<void> {
    this.assertReceiptsDraft(documents.receipts);
    if (keepInvoice) {
      await this.invoiceLinesService.deleteAll(invoice);
    } else {
      await this.invoicesService.delete(invoice);
    }
    for (const receipt of documents.receipts) {
      await this.goodsReceiptsService.delete(receipt);
      await this.deliveriesService.deleteForPurchase({
        id: receipt.inboundDeliveryId,
        deliveryNumber: receipt.deliveryNumber,
        source: receipt.deliverySource,
      });
    }
    await this.orderingService.removeEmptyDirectOrders(documents.purchaseOrderIds);
  }

  // Returns the PO line a direct purchase's allocation was just ordered on
  private orderLineOf(planned: ReceiveWithInvoiceLinePlan, lineByAllocation: Map<string, string>): string {
    const lineId = planned.allocationId ? lineByAllocation.get(planned.allocationId) : undefined;
    if (lineId) return lineId;
    throw new ConflictException({
      label: 'Not Ordered',
      detail: 'An invoice line has no purchase order line to receive.',
    });
  }

  // Puts each invoice line away on its PO line's receipt item, in a lot of its own when the item is lot-tracked, and adds
  // the invoice line invoicing it, in the caller's transaction
  private async receiveLines(
    invoice: InvoiceForLines,
    goodsReceiptId: string,
    lines: (ReceiveWithInvoiceLinePlan & { purchaseOrderItemId: string })[],
    leCurrencyCode: string,
  ): Promise<void> {
    const items = await this.goodsReceiptItemsService.findByReceiptId(goodsReceiptId);
    const invoiceLines: PreparedSupplierBillingLine[] = [];
    for (const planned of lines) {
      const item = items.find((receiptItem) => receiptItem.purchaseOrderItemId === planned.purchaseOrderItemId);
      if (!item) continue;
      const context = await this.goodsReceiptItemsService.findDraftContextOrThrow(goodsReceiptId, item.id);
      const lotId = planned.lot
        ? (
            await this.lotsService.addLot(
              context,
              { goodsReceiptId, itemId: item.id, ...planned.lot },
              planned.size,
              leCurrencyCode,
            )
          ).data.id
        : null;
      await this.receiptLinesService.addLine(
        context,
        {
          goodsReceiptId,
          itemId: item.id,
          goodsReceiptLotId: lotId,
          locationId: planned.locationId,
        },
        {
          quantity: this.receivedQtyOf([planned]),
          primaryUomQty: this.receivedPrimaryQtyOf([planned]),
          pieces: planned.pieces,
        },
      );
      invoiceLines.push(
        await this.invoiceLinesService.prepare(
          invoice,
          {
            lineType: SupplierBillingLineTypeValues.ITEM,
            purchaseOrderItemId: item.purchaseOrderItemId,
            goodsReceiptItemId: item.id,
            goodsReceiptLotId: lotId,
            invoicedQty: planned.line.quantity,
            freeQty: planned.line.freeQty,
            unitPrice: planned.line.unitPrice,
            pricedByContent: planned.line.pricedByContent,
            discountAmount: planned.line.discountAmount,
            taxAmount: planned.line.taxAmount,
          },
          { allowDraftReceipt: true },
        ),
      );
    }
    await this.invoiceLinesService.createMany(invoice, invoiceLines);
  }

  // Sums what the invoice lines of one PO line receive (invoiced and free) in its unit
  private receivedQtyOf(lines: ReceiveWithInvoiceLinePlan[]): number {
    return lines
      .reduce((total, planned) => total.plus(planned.line.quantity).plus(planned.line.freeQty), new Decimal(0))
      .toNumber();
  }

  // Sums what invoice lines receive in primary units: what a batch counted in pieces weighed, else each part rounded as
  // its invoice line invoices it
  private receivedPrimaryQtyOf(lines: ReceiveWithInvoiceLinePlan[]): number {
    return lines
      .reduce((total, planned) => {
        if (planned.size && planned.pieces !== null) return total.plus(planned.size.primaryUomQty);
        const invoiced = planned.primaryPerUnit.times(planned.line.quantity).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
        const free = planned.primaryPerUnit.times(planned.line.freeQty).toDecimalPlaces(3, Decimal.ROUND_HALF_UP);
        return total.plus(invoiced).plus(free);
      }, new Decimal(0))
      .toNumber();
  }

  // Rejects removing an invoice whose receipts are already posted
  private assertReceiptsDraft(receipts: GoodsReceiptRow[]): void {
    const posted = receipts.find((receipt) => receipt.status !== GoodsReceiptStatusValues.DRAFT);
    if (!posted) return;
    throw new ConflictException({
      label: 'Receipt Posted',
      detail: `Goods receipt "${posted.grNumber}" of this invoice is posted, so the invoice can no longer change.`,
    });
  }
}
