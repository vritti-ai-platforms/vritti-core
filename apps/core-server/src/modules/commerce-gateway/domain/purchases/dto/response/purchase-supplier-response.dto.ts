import {
  GOODS_RECEIPT_STATUSES,
  type GoodsReceiptStatus,
} from '@commerce/goods-receipts/dto/response/goods-receipt-response.dto';
import {
  INBOUND_DELIVERY_SOURCES,
  INBOUND_DELIVERY_STATUSES,
  type InboundDeliverySource,
  type InboundDeliveryStatus,
} from '@commerce/inbound-deliveries/dto/response/inbound-delivery-response.dto';
import {
  PURCHASE_ORDER_INVOICE_STATUSES,
  PURCHASE_ORDER_RECEIPT_STATUSES,
  PURCHASE_ORDER_STATUSES,
  type PurchaseOrderInvoiceStatus,
  type PurchaseOrderReceiptStatus,
  type PurchaseOrderStatus,
} from '@commerce/purchase-orders/dto/response/purchase-order-response.dto';
import {
  SUPPLIER_INVOICE_STATUSES,
  type SupplierInvoiceStatus,
} from '@commerce/supplier-invoices/dto/response/supplier-invoice-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class PurchaseSupplierOrderResponseDto {
  @ApiProperty({ description: 'Purchase order ID' })
  id: string;

  @ApiProperty({ description: 'PO number', example: 'PO-202611-0001' })
  poNumber: string;

  @ApiProperty({ description: 'PO status', enum: PURCHASE_ORDER_STATUSES })
  status: PurchaseOrderStatus;

  @ApiProperty({ description: 'How much of the order is received', enum: PURCHASE_ORDER_RECEIPT_STATUSES })
  receiptStatus: PurchaseOrderReceiptStatus;

  @ApiProperty({ description: 'How much of what was received is invoiced', enum: PURCHASE_ORDER_INVOICE_STATUSES })
  invoiceStatus: PurchaseOrderInvoiceStatus;

  @ApiProperty({ description: 'PO currency code (ISO 4217)', example: 'INR' })
  currencyCode: string;
}

export class PurchaseSupplierDeliveryResponseDto {
  @ApiProperty({ description: 'Inbound delivery ID' })
  id: string;

  @ApiProperty({ description: 'Delivery number', example: 'IBD-202611-0001' })
  deliveryNumber: string;

  @ApiProperty({ description: 'Delivery status', enum: INBOUND_DELIVERY_STATUSES })
  status: InboundDeliveryStatus;

  @ApiProperty({
    description:
      'ANNOUNCED by the create inbound delivery action, GOODS_RECEIPT behind a goods receipt, SUPPLIER_INVOICE by a Receive with Invoice',
    enum: INBOUND_DELIVERY_SOURCES,
  })
  source: InboundDeliverySource;

  @ApiProperty({ description: 'Date the goods are expected (YYYY-MM-DD)' })
  expectedDeliveryDate: string;

  @ApiPropertyOptional({ description: 'Open draft goods receipt against the delivery', type: String, nullable: true })
  receiptDraftId: string | null;
}

export class PurchaseSupplierReceiptResponseDto {
  @ApiProperty({ description: 'Goods receipt ID' })
  id: string;

  @ApiProperty({ description: 'GR number', example: 'GR-202611-0001' })
  grNumber: string;

  @ApiProperty({ description: 'Receipt status', enum: GOODS_RECEIPT_STATUSES })
  status: GoodsReceiptStatus;

  @ApiProperty({ description: 'Date the goods were received' })
  receivedDate: string;
}

export class PurchaseSupplierInvoiceResponseDto {
  @ApiProperty({ description: 'Supplier invoice ID' })
  id: string;

  @ApiProperty({ description: "The supplier's invoice number" })
  invoiceNumber: string;

  @ApiProperty({ description: 'Invoice status', enum: SUPPLIER_INVOICE_STATUSES })
  status: SupplierInvoiceStatus;

  @ApiProperty({ description: 'Open holds that block payment' })
  openHoldCount: number;

  @ApiProperty({ description: 'Whether it is a Receive with Invoice, opened in the Receive with Invoice screen' })
  isReceiveWithInvoice: boolean;
}

export class PurchaseSupplierDocumentListResponseDto {
  @ApiProperty({
    type: [PurchaseSupplierOrderResponseDto],
    description: "The supplier's purchase orders scheduling the purchase's allocations",
  })
  purchaseOrders: PurchaseSupplierOrderResponseDto[];

  @ApiProperty({ type: [PurchaseSupplierDeliveryResponseDto], description: 'Inbound deliveries on those orders' })
  deliveries: PurchaseSupplierDeliveryResponseDto[];

  @ApiProperty({ type: [PurchaseSupplierReceiptResponseDto], description: 'Goods receipts on those orders' })
  receipts: PurchaseSupplierReceiptResponseDto[];

  @ApiProperty({ type: [PurchaseSupplierInvoiceResponseDto], description: 'Supplier invoices of those orders' })
  invoices: PurchaseSupplierInvoiceResponseDto[];
}

export class PurchaseSupplierDocumentsResponseDto {
  @ApiProperty({ description: 'Supplier ID' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({ type: () => PurchaseSupplierDocumentListResponseDto })
  documents: PurchaseSupplierDocumentListResponseDto;
}

export class PurchaseSupplierSummaryResponseDto {
  @ApiProperty({ description: 'Supplier ID' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({ description: "The purchase's items allocated to the supplier" })
  itemCount: number;

  @ApiProperty({
    type: () => CurrencyAmountDto,
    description: "What the allocations to the supplier come to, in the legal entity's currency",
  })
  sourcedTotal: CurrencyAmountDto;

  @ApiProperty({ description: 'Whether an allocation to the supplier has no price yet' })
  hasUnpricedAllocations: boolean;

  @ApiProperty({ description: "Quantity allocated to the supplier, in the items' primary units" })
  allocatedPrimaryQty: number;

  @ApiProperty({ description: 'Quantity on draft POs or POs waiting for approval, in primary units' })
  onDraftPrimaryQty: number;

  @ApiProperty({ description: 'Quantity ordered on sent POs, in primary units' })
  orderedPrimaryQty: number;

  @ApiProperty({ description: 'Quantity received, net of returns, in primary units' })
  receivedPrimaryQty: number;

  @ApiProperty({ description: 'Quantity invoiced, in primary units' })
  invoicedPrimaryQty: number;

  @ApiProperty({
    type: [PurchaseSupplierOrderResponseDto],
    description: "The supplier's purchase orders scheduling the purchase's allocations",
  })
  purchaseOrders: PurchaseSupplierOrderResponseDto[];
}
