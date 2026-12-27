import type { GoodsReceiptLineRow } from '@domain/goods-receipt-lines/repositories/goods-receipt-lines.repository';
import type { GoodsReceiptRow } from '@domain/goods-receipts/repositories/goods-receipts.repository';
import type { PurchaseOrderItemRow } from '@domain/purchase-order-items/repositories/purchase-order-items.repository';
import type { SupplierBillingHoldDto } from '@domain/supplier-billing/dto/entity/supplier-billing-hold.dto';
import type {
  SupplierBillingPurchaseRef,
  SupplierBillingRow,
} from '@domain/supplier-billing/repositories/supplier-billing.repository';
import type { SupplierBillingLineRow } from '@domain/supplier-billing/repositories/supplier-billing-lines.repository';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { formatISO, parseISO } from 'date-fns';
import { type ExchangeRatio } from '@/db/schema';
import { ReceiveWithInvoiceOpenLineDto } from './receive-with-invoice-open-line.dto';

export type ReceiveWithInvoiceStatus = 'DRAFT' | 'POSTED';

export interface ReceiveWithInvoiceLineSource {
  orderLine: PurchaseOrderItemRow;
  allocationId: string | null;
  purchase: { id: string; purchaseNumber: string } | null;
}

export class ReceiveWithInvoiceDetailLineDto {
  allocationId: string | null;
  purchaseOrderItemId: string;
  quantity: number;
  freeQty: number;
  unitPrice: CurrencyAmountDto;
  discountAmount: CurrencyAmountDto;
  taxAmount: CurrencyAmountDto;
  lotNumber: string | null;
  expiryDate: string | null;
  manufacturingDate: string | null;
  mrp: CurrencyAmountDto;
  locationId: string | null;
  inventoryItemName: string;
  uomSymbol: string;
  isLotTracked: boolean;
  purchaseId: string | null;
  purchaseNumber: string | null;

  // Shapes a Receive with Invoice line from its supplier invoice line, the PO line it receives (with the direct purchase
  // allocation it orders, when one) and the receipt line it put away (with its batch); unset amounts are zero and the MRP
  // is in the legal entity's currency
  static from(
    line: SupplierBillingLineRow,
    source: ReceiveWithInvoiceLineSource,
    receiptLine: GoodsReceiptLineRow | undefined,
    currencyCode: string,
    leCurrencyCode: string,
  ): ReceiveWithInvoiceDetailLineDto {
    const dto = new ReceiveWithInvoiceDetailLineDto();
    dto.allocationId = source.allocationId;
    dto.purchaseOrderItemId = source.orderLine.id;
    dto.quantity = line.invoicedQty ?? 0;
    dto.freeQty = line.freeQty ?? 0;
    dto.unitPrice = CurrencyAmountDto.from(line.unitPrice, currencyCode);
    dto.discountAmount = CurrencyAmountDto.from(line.discountAmount, currencyCode);
    dto.taxAmount = CurrencyAmountDto.from(line.taxAmount, currencyCode);
    dto.lotNumber = receiptLine?.lotNumber ?? null;
    dto.expiryDate = ReceiveWithInvoiceDetailLineDto.dateOf(receiptLine?.lotExpiryDate ?? null);
    dto.manufacturingDate = ReceiveWithInvoiceDetailLineDto.dateOf(receiptLine?.lotManufacturingDate ?? null);
    dto.mrp = CurrencyAmountDto.from(receiptLine?.lotMrp ?? 0n, leCurrencyCode);
    dto.locationId = receiptLine?.locationId ?? null;
    dto.inventoryItemName = source.orderLine.inventoryItemName ?? '';
    dto.uomSymbol = source.orderLine.orderUomSymbol;
    dto.isLotTracked = ReceiveWithInvoiceOpenLineDto.isLotTracked(source.orderLine);
    dto.purchaseId = source.purchase?.id ?? null;
    dto.purchaseNumber = source.purchase?.purchaseNumber ?? null;
    return dto;
  }

  // Returns the calendar date of a stored lot date
  private static dateOf(value: string | null): string | null {
    return value === null ? null : formatISO(parseISO(value), { representation: 'date' });
  }
}

export interface ReceiveWithInvoiceDetails {
  status: ReceiveWithInvoiceStatus;
  leCurrencyCode: string;
  receipts: GoodsReceiptRow[];
  lines: ReceiveWithInvoiceDetailLineDto[];
  holds: SupplierBillingHoldDto[];
}

export class ReceiveWithInvoiceDetailDto {
  supplierBillingId: string;
  siteId: string;
  status: ReceiveWithInvoiceStatus;
  supplierId: string;
  supplierName: string;
  documentNumber: string;
  documentDate: string;
  taxDate: string | null;
  currencyCode: string;
  exchangeRate: ExchangeRatio | null;
  receivedDate: string;
  defaultLocationId: string | null;
  supplierDeliveryNoteNumber: string | null;
  notes: string | null;
  lines: ReceiveWithInvoiceDetailLineDto[];
  purchases: SupplierBillingPurchaseRef[];
  goodsReceipts: { id: string; grNumber: string }[];
  holds: SupplierBillingHoldDto[];

  // Shapes a Receive with Invoice from its invoice and receipts: the received date and delivery note are the first receipt's,
  // the default location the first line's; a tax date equal to the invoice date and the rate of an invoice in the legal
  // entity's currency read as unset
  static from(
    invoice: SupplierBillingRow & { siteId: string },
    details: ReceiveWithInvoiceDetails,
  ): ReceiveWithInvoiceDetailDto {
    const [firstReceipt] = details.receipts;
    const dto = new ReceiveWithInvoiceDetailDto();
    dto.supplierBillingId = invoice.id;
    dto.siteId = invoice.siteId;
    dto.status = details.status;
    dto.supplierId = invoice.supplierId;
    dto.supplierName = invoice.supplierName ?? '';
    dto.documentNumber = invoice.documentNumber;
    dto.documentDate = invoice.documentDate;
    dto.taxDate = invoice.taxDate === invoice.documentDate ? null : invoice.taxDate;
    dto.currencyCode = invoice.currencyCode;
    dto.exchangeRate = invoice.currencyCode === details.leCurrencyCode ? null : invoice.exchangeRate;
    dto.receivedDate = firstReceipt?.receivedDate ?? invoice.documentDate;
    dto.defaultLocationId = details.lines[0]?.locationId ?? null;
    dto.supplierDeliveryNoteNumber = firstReceipt?.supplierDeliveryNoteNumber ?? null;
    dto.notes = invoice.notes;
    dto.lines = details.lines;
    dto.purchases = invoice.purchases;
    dto.goodsReceipts = details.receipts.map((receipt) => ({ id: receipt.id, grNumber: receipt.grNumber }));
    dto.holds = details.holds;
    return dto;
  }
}
