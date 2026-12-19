import { INBOUND_DELIVERY_SOURCES } from '@commerce/inbound-deliveries/dto/response/inbound-delivery-response.dto';
import { PurchaseReferenceResponseDto } from '@commerce/purchases/dto/response/purchase-reference-response.dto';
import {
  SUPPLIER_BILLING_STATUSES,
  type SupplierBillingStatus,
} from '@commerce/supplier-billing/dto/response/supplier-billing-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TRANSIT_LOSS_BEARERS, type TransitLossBearer } from '../request/update-goods-receipt.dto';

export const GOODS_RECEIPT_STATUSES = ['DRAFT', 'POSTED'] as const;
export type GoodsReceiptStatus = (typeof GOODS_RECEIPT_STATUSES)[number];

export class GoodsReceiptSelfInvoiceResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ description: 'Our self-invoice number' })
  documentNumber: string;

  @ApiProperty({ enum: SUPPLIER_BILLING_STATUSES })
  status: SupplierBillingStatus;
}

export class GoodsReceiptResponseDto {
  @ApiProperty({ description: 'Goods receipt ID' })
  id: string;

  @ApiProperty({ description: 'GR number', example: 'GR-202611-0001' })
  grNumber: string;

  @ApiProperty({ description: 'Legal entity the receipt belongs to' })
  legalEntityId: string;

  @ApiProperty({ description: 'Site the goods were received at — the site of every purchase order on it' })
  siteId: string;

  @ApiProperty({ description: 'Supplier the goods arrived from' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({
    type: [PurchaseReferenceResponseDto],
    description: 'Purchases whose allocations are scheduled on the purchase order lines it counts',
  })
  purchases: PurchaseReferenceResponseDto[];

  @ApiPropertyOptional({
    description:
      'Supplier invoice of the Receive with Invoice the receipt belongs to; it is edited only through that invoice',
    type: String,
    nullable: true,
  })
  receiveWithInvoiceInvoiceId: string | null;

  @ApiProperty({
    type: [GoodsReceiptSelfInvoiceResponseDto],
    description: 'Our self-invoices billing what the receipt took in on self-invoiced orders, cancelled ones left out',
  })
  selfInvoices: GoodsReceiptSelfInvoiceResponseDto[];

  @ApiProperty({ description: 'Receipt status', enum: GOODS_RECEIPT_STATUSES })
  status: string;

  @ApiProperty({
    description: 'True for a draft whose every item is fully distributed to balanced lines — the Post gate',
  })
  isPostable: boolean;

  @ApiProperty({ description: 'Number of items counted on the receipt' })
  itemCount: number;

  @ApiProperty({ description: 'Inbound delivery the goods arrived on' })
  inboundDeliveryId: string;

  @ApiProperty({ description: 'Number of the inbound delivery', example: 'IBD-202611-0001' })
  deliveryNumber: string;

  @ApiProperty({
    description:
      'Source of the delivery received: ANNOUNCED for every manual receipt; GOODS_RECEIPT or SUPPLIER_BILLING when a Purchase created it',
    enum: INBOUND_DELIVERY_SOURCES,
  })
  deliverySource: string;

  @ApiPropertyOptional({ description: 'Carrier of the inbound delivery', nullable: true })
  carrier: string | null;

  @ApiPropertyOptional({ description: 'Tracking number of the inbound delivery', nullable: true })
  trackingNumber: string | null;

  @ApiPropertyOptional({
    description: "Number on the supplier's delivery note, from the inbound delivery",
    nullable: true,
  })
  supplierDeliveryNoteNumber: string | null;

  @ApiPropertyOptional({
    description: "Date on the supplier's delivery note (YYYY-MM-DD), from the inbound delivery",
    nullable: true,
  })
  supplierDeliveryNoteDate: string | null;

  @ApiProperty({ type: [String], description: 'Numbers of the purchase orders whose lines the receipt counts, sorted' })
  poNumbers: string[];

  @ApiPropertyOptional({
    description: "Latest expected delivery date (YYYY-MM-DD) of the receipt's purchase order lines",
    nullable: true,
  })
  expectedDeliveryDate: string | null;

  @ApiProperty({ description: 'Date the goods were received' })
  receivedDate: string;

  @ApiPropertyOptional({ description: 'Notes', nullable: true })
  notes: string | null;

  @ApiPropertyOptional({ description: 'Why stock from another of our sites is written off', nullable: true })
  writeOffReason: string | null;

  @ApiPropertyOptional({
    description: 'From another of our companies: whose loss what is written off is',
    enum: TRANSIT_LOSS_BEARERS,
    nullable: true,
  })
  transitLossBorneBy: TransitLossBearer | null;

  @ApiProperty({ description: 'Shipped by a site of another of our companies' })
  suppliedByOtherCompany: boolean;

  @ApiPropertyOptional({ description: 'ISO timestamp of posting', nullable: true })
  postedAt: string | null;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;
}
