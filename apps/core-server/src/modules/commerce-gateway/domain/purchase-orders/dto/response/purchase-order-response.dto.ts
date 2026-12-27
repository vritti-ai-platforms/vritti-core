import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import {
  type PurchaseOrdering,
  PurchaseOrderingValues,
} from '@commerce/purchases/constants/purchase-controls.constants';
import { PurchaseReferenceResponseDto } from '@commerce/purchases/dto/response/purchase-reference-response.dto';
import { ApiProperty, ApiPropertyOptional, getSchemaPath } from '@nestjs/swagger';
import { AddressDto } from '@vritti/api-sdk/address';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export const PURCHASE_ORDER_STATUSES = [
  'DRAFT',
  'PENDING_APPROVAL',
  'APPROVED',
  'SENT',
  'CONFIRMED',
  'DELIVERY_COMPLETED',
  'CANCELLED',
] as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];
export const PurchaseOrderStatusValues = {
  DRAFT: 'DRAFT',
  PENDING_APPROVAL: 'PENDING_APPROVAL',
  APPROVED: 'APPROVED',
  SENT: 'SENT',
  CONFIRMED: 'CONFIRMED',
  DELIVERY_COMPLETED: 'DELIVERY_COMPLETED',
  CANCELLED: 'CANCELLED',
} as const satisfies Record<PurchaseOrderStatus, PurchaseOrderStatus>;

export const PURCHASE_ORDER_RECEIPT_STATUSES = ['NOT_RECEIVED', 'PARTIAL', 'RECEIVED'] as const;
export type PurchaseOrderReceiptStatus = (typeof PURCHASE_ORDER_RECEIPT_STATUSES)[number];

export const PURCHASE_ORDER_BILLING_STATUSES = ['NOTHING_TO_INVOICE', 'TO_INVOICE', 'PARTIAL', 'INVOICED'] as const;
export type PurchaseOrderBillingStatus = (typeof PURCHASE_ORDER_BILLING_STATUSES)[number];

export class PurchaseOrderResponseDto {
  @ApiProperty({
    description:
      "Whether the goods may arrive with no order, as the supplier's buying terms had it; what confirms and invoices the goods is on each line",
    enum: PurchaseOrderingValues,
  })
  ordering: PurchaseOrdering;

  @ApiProperty({ description: 'Purchase order ID' })
  id: string;

  @ApiProperty({ description: 'Legal entity the purchase order belongs to' })
  legalEntityId: string;

  @ApiProperty({ description: 'Site the purchase order is raised for' })
  siteId: string;

  @ApiPropertyOptional({
    description: 'Purchasing organization the purchase order belongs to; null for one raised outside any',
    type: String,
    nullable: true,
  })
  purchasingOrganizationId: string | null;

  @ApiProperty({ description: 'Purchasing group (desk) that handles the purchase order', format: 'uuid' })
  purchasingGroupId: string;

  @ApiProperty({
    description:
      "Whether the caller buys for the purchase order's purchasing group and so may act on it; others' are read-only",
  })
  isCallersGroup: boolean;

  @ApiProperty({ description: 'Supplier ID' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({
    description:
      "The supplier's party ID, whose contacts, emails, phones and addresses the supplier contact is picked from",
  })
  supplierPartyId: string;

  @ApiProperty({
    description:
      "Name of the supplier's order contact, copied from the purchasing organization's supplier terms when the PO was created or set on the draft, kept as sent",
    type: String,
    nullable: true,
  })
  orderContactName: string | null;

  @ApiProperty({
    description:
      "Supplier email the order goes to, copied from the purchasing organization's supplier terms when the PO was created or set on the draft, kept as sent",
    type: String,
    nullable: true,
  })
  orderEmail: string | null;

  @ApiProperty({
    description:
      "Supplier phone for the order, copied from the purchasing organization's supplier terms when the PO was created or set on the draft, kept as sent",
    type: String,
    nullable: true,
  })
  orderPhone: string | null;

  @ApiProperty({
    description:
      "Supplier address the order goes to, copied from the purchasing organization's supplier terms when the PO was created or set on the draft, kept as sent",
    type: AddressDto,
    nullable: true,
  })
  orderAddress: AddressDto | null;

  @ApiProperty({ description: 'PO number', example: 'PO-202611-0001' })
  poNumber: string;

  @ApiProperty({ description: 'PO status in its manual workflow', enum: PURCHASE_ORDER_STATUSES })
  status: PurchaseOrderStatus;

  @ApiProperty({
    description: 'How much of the order posted goods receipts accepted',
    enum: PURCHASE_ORDER_RECEIPT_STATUSES,
  })
  receiptStatus: PurchaseOrderReceiptStatus;

  @ApiProperty({
    description: 'How much of what was received posted supplier invoices cover',
    enum: PURCHASE_ORDER_BILLING_STATUSES,
  })
  invoiceStatus: PurchaseOrderBillingStatus;

  @ApiPropertyOptional({
    description:
      "Payment term, from the supplier's enrollment at the order's site; null for a PO to one of our sites, which has none",
    type: String,
    nullable: true,
  })
  paymentTermId: string | null;

  @ApiPropertyOptional({
    description:
      'The site of ours the supplier is, which confirming the PO places an order at; null for an outside supplier',
    type: String,
    format: 'uuid',
    nullable: true,
  })
  supplyingSiteId: string | null;

  @ApiProperty({
    description: 'Whether a supplier invoice follows; never for a PO between sites of ours under one tax registration',
  })
  invoiceExpected: boolean;

  @ApiProperty({
    type: [PurchaseReferenceResponseDto],
    description: 'Purchases whose allocations are scheduled on its lines; empty for a manual order',
  })
  purchases: PurchaseReferenceResponseDto[];

  @ApiProperty({ description: "PO currency code (ISO 4217) — one of the supplier's currencies", example: 'USD' })
  currencyCode: string;

  @ApiProperty({
    description: "1 unit of the PO currency in the legal entity's currency; 1 when the PO is in that currency",
    type: () => ExchangeRatioDto,
  })
  exchangeRate: ExchangeRatioDto;

  @ApiProperty({
    description:
      "Whether goods receipts of the order take its rate; when not, each takes the organization's rate on the day it arrives",
  })
  exchangeRateFixed: boolean;

  @ApiProperty({
    description: "Rates from the supplier's other currencies into the PO currency, each as whole numbers",
    example: { USD: { fromUnits: 100, toUnits: 8325 } },
    type: 'object',
    additionalProperties: { $ref: getSchemaPath(ExchangeRatioDto) },
  })
  conversionRates: Record<string, ExchangeRatioDto>;

  @ApiProperty({ description: 'Order date (YYYY-MM-DD)' })
  orderDate: string;

  @ApiProperty({ description: 'Date tax is determined on (YYYY-MM-DD); lines follow it unless overridden' })
  taxDate: string;

  @ApiPropertyOptional({
    description: 'Latest date one of the lines is expected to be delivered (YYYY-MM-DD); null without lines',
    nullable: true,
  })
  latestExpectedDeliveryDate: string | null;

  @ApiPropertyOptional({ description: 'Notes', nullable: true })
  notes: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Sum of the line totals in the PO currency' })
  totalAmount: CurrencyAmountDto;

  @ApiProperty({
    description: 'True once a goods receipt of the PO is posted; its supplier, prices and rates are then locked',
  })
  hasPostedGoodsReceipt: boolean;

  @ApiProperty({ description: "Whether the supplier's enrollment asked for approval when the order was last sent" })
  approvalEnabled: boolean;

  @ApiProperty({ description: "Whether the supplier's enrollment asks for a quality check of its receipts" })
  qualityCheckEnabled: boolean;

  @ApiPropertyOptional({ description: 'User who last asked to send the order', type: String, nullable: true })
  sendRequestedBy: string | null;

  @ApiPropertyOptional({
    description: 'ISO timestamp the order was last asked to be sent',
    type: String,
    nullable: true,
  })
  sendRequestedAt: string | null;

  @ApiPropertyOptional({ description: 'User who approved the order', type: String, nullable: true })
  approvedBy: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp the order was approved', type: String, nullable: true })
  approvedAt: string | null;

  @ApiPropertyOptional({ description: 'Why the order was last rejected', type: String, nullable: true })
  rejectionReason: string | null;

  @ApiPropertyOptional({ description: 'User who last rejected the order', type: String, nullable: true })
  rejectedBy: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp the order was last rejected', type: String, nullable: true })
  rejectedAt: string | null;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}
