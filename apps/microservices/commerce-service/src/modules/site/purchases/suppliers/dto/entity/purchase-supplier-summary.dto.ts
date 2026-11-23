import type { GoodsReceiptRow } from '@domain/goods-receipts/repositories/goods-receipts.repository';
import type { InboundDeliveryRow } from '@domain/inbound-deliveries/repositories/inbound-deliveries.repository';
import type { PurchaseOrderRow } from '@domain/purchase-orders/repositories/purchase-orders.repository';
import type { SupplierInvoiceRow } from '@domain/supplier-invoices/repositories/supplier-invoices.repository';
import type { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type {
  GoodsReceiptStatus,
  InboundDeliverySource,
  InboundDeliveryStatus,
  PurchaseOrderInvoiceStatus,
  PurchaseOrderReceiptStatus,
  PurchaseOrderStatus,
  SupplierInvoiceStatus,
} from '@/db/schema';

export interface PurchaseSupplierDocumentRows {
  purchaseOrders: PurchaseOrderRow[];
  deliveries: InboundDeliveryRow[];
  receipts: GoodsReceiptRow[];
  invoices: SupplierInvoiceRow[];
}

export class PurchaseSupplierOrderDto {
  id: string;
  poNumber: string;
  status: PurchaseOrderStatus;
  receiptStatus: PurchaseOrderReceiptStatus;
  invoiceStatus: PurchaseOrderInvoiceStatus;
  currencyCode: string;
}

export class PurchaseSupplierDeliveryDto {
  id: string;
  deliveryNumber: string;
  status: InboundDeliveryStatus;
  source: InboundDeliverySource;
  expectedDeliveryDate: string;
  receiptDraftId: string | null;
}

export class PurchaseSupplierReceiptDto {
  id: string;
  grNumber: string;
  status: GoodsReceiptStatus;
  receivedDate: string;
}

export class PurchaseSupplierInvoiceDto {
  id: string;
  invoiceNumber: string;
  status: SupplierInvoiceStatus;
  openHoldCount: number;
  isReceiveWithInvoice: boolean;
}

export class PurchaseSupplierDocumentListDto {
  purchaseOrders: PurchaseSupplierOrderDto[];
  deliveries: PurchaseSupplierDeliveryDto[];
  receipts: PurchaseSupplierReceiptDto[];
  invoices: PurchaseSupplierInvoiceDto[];

  // Shapes a supplier's documents on a purchase as the chips its group links to their features
  static from(documents: PurchaseSupplierDocumentRows): PurchaseSupplierDocumentListDto {
    const dto = new PurchaseSupplierDocumentListDto();
    dto.purchaseOrders = documents.purchaseOrders.map((po) => ({
      id: po.id,
      poNumber: po.poNumber,
      status: po.status,
      receiptStatus: po.receiptStatus,
      invoiceStatus: po.invoiceStatus,
      currencyCode: po.currencyCode,
    }));
    dto.deliveries = documents.deliveries.map((delivery) => ({
      id: delivery.id,
      deliveryNumber: delivery.deliveryNumber,
      status: delivery.status,
      source: delivery.source,
      expectedDeliveryDate: delivery.expectedDeliveryDate,
      receiptDraftId: delivery.draftGoodsReceiptId,
    }));
    dto.receipts = documents.receipts.map((receipt) => ({
      id: receipt.id,
      grNumber: receipt.grNumber,
      status: receipt.status,
      receivedDate: receipt.receivedDate,
    }));
    dto.invoices = documents.invoices.map((invoice) => ({
      id: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      openHoldCount: invoice.openHoldCount,
      isReceiveWithInvoice: invoice.isReceiveWithInvoice,
    }));
    return dto;
  }
}

export class PurchaseSupplierDocumentsDto {
  supplierId: string;
  supplierName: string;
  documents: PurchaseSupplierDocumentListDto;
}

export class PurchaseSupplierSummaryDto {
  supplierId: string;
  supplierName: string;
  itemCount: number;
  sourcedTotal: CurrencyAmountDto;
  hasUnpricedAllocations: boolean;
  allocatedPrimaryQty: number;
  onDraftPrimaryQty: number;
  orderedPrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;
  purchaseOrders: PurchaseSupplierOrderDto[];
}
