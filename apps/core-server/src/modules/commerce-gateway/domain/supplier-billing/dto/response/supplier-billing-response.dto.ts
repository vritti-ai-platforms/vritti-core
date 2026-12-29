import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import { PurchaseReferenceResponseDto } from '@commerce/purchases/dto/response/purchase-reference-response.dto';
import {
  type DeliveryCostCategory,
  DeliveryCostCategoryValues,
} from '@commerce/supplier-delivery-costs/delivery-cost-values';
import { ContentPriceResponseDto } from '@commerce/uom/dto/response/content-price-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export const SUPPLIER_BILLING_DOCUMENT_TYPES = [
  'INVOICE',
  'CREDIT_NOTE',
  'DEBIT_NOTE',
  'DOWN_PAYMENT_REQUEST',
] as const;
export type SupplierBillingDocumentType = (typeof SUPPLIER_BILLING_DOCUMENT_TYPES)[number];

export const SUPPLIER_BILLING_STATUSES = ['DRAFT', 'POSTED', 'CANCELLED'] as const;
export type SupplierBillingStatus = (typeof SUPPLIER_BILLING_STATUSES)[number];
export const SupplierBillingStatusValues = {
  DRAFT: 'DRAFT',
  POSTED: 'POSTED',
  CANCELLED: 'CANCELLED',
} as const satisfies Record<SupplierBillingStatus, SupplierBillingStatus>;

export const SUPPLIER_BILLING_SOURCES = ['ENTERED', 'SELF_INVOICED', 'INTERCOMPANY'] as const;
export type SupplierBillingSource = (typeof SUPPLIER_BILLING_SOURCES)[number];
export const SupplierBillingSourceValues = {
  ENTERED: 'ENTERED',
  SELF_INVOICED: 'SELF_INVOICED',
  INTERCOMPANY: 'INTERCOMPANY',
} as const satisfies Record<SupplierBillingSource, SupplierBillingSource>;

export const SUPPLIER_BILLING_PAYMENT_STATUSES = ['UNPAID', 'PARTIAL', 'PAID'] as const;
export type SupplierBillingPaymentStatus = (typeof SUPPLIER_BILLING_PAYMENT_STATUSES)[number];

export const SUPPLIER_BILLING_LINE_TYPES = [
  'ITEM',
  'CHARGE',
  'DELIVERY_COST',
  'IMPORT_COST',
  'DUTY_REIMBURSEMENT',
] as const;
export type SupplierBillingLineType = (typeof SUPPLIER_BILLING_LINE_TYPES)[number];
export const SupplierBillingLineTypeValues = {
  ITEM: 'ITEM',
  CHARGE: 'CHARGE',
  DELIVERY_COST: 'DELIVERY_COST',
  IMPORT_COST: 'IMPORT_COST',
  DUTY_REIMBURSEMENT: 'DUTY_REIMBURSEMENT',
} as const satisfies Record<SupplierBillingLineType, SupplierBillingLineType>;

export const SUPPLIER_BILLING_HOLD_CODES = [
  'PRICE_DIFFERS',
  'INVOICED_MORE_THAN_ORDERED',
  'FREE_SHORT',
  'RATE_DIFFERS',
  'SHORT_EXPIRY',
  'QTY_NOT_RECEIVED',
  'QTY_NOT_RELEASED',
  'MRP_DIFFERS',
] as const;
export type SupplierBillingHoldCode = (typeof SUPPLIER_BILLING_HOLD_CODES)[number];

export const SUPPLIER_BILLING_HOLD_STATUSES = ['OPEN', 'RELEASED', 'RESOLVED'] as const;
export type SupplierBillingHoldStatus = (typeof SUPPLIER_BILLING_HOLD_STATUSES)[number];

export class SupplierBillingHoldResponseDto {
  @ApiProperty({ description: 'Hold ID' })
  id: string;

  @ApiProperty({ description: 'Invoice ID' })
  supplierBillingId: string;

  @ApiPropertyOptional({ description: 'Line the hold is on; null for a header hold', type: String, nullable: true })
  supplierBillingLineId: string | null;

  @ApiProperty({ description: 'Match check that raised the hold', enum: SUPPLIER_BILLING_HOLD_CODES })
  code: SupplierBillingHoldCode;

  @ApiProperty({ description: 'What differs, for people', example: 'PO INR 20.00, invoice INR 21.00.' })
  detail: string;

  @ApiProperty({ description: 'Whether the hold stops payment while open; SHORT_EXPIRY is information only' })
  blocksPayment: boolean;

  @ApiProperty({
    description: 'OPEN until released by a person or resolved when its cause goes away',
    enum: SUPPLIER_BILLING_HOLD_STATUSES,
  })
  status: SupplierBillingHoldStatus;

  @ApiPropertyOptional({ description: 'User who released the hold', type: String, nullable: true })
  releasedBy: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp of release', type: String, nullable: true })
  releasedAt: string | null;

  @ApiPropertyOptional({ description: 'Why the hold was released', type: String, nullable: true })
  releaseReason: string | null;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}

export class SupplierBillingLineResponseDto {
  @ApiProperty({ description: 'Line ID' })
  id: string;

  @ApiProperty({ description: 'Invoice ID' })
  supplierBillingId: string;

  @ApiProperty({
    description: 'ITEM invoices received stock, CHARGE is a landed cost',
    enum: SUPPLIER_BILLING_LINE_TYPES,
  })
  lineType: SupplierBillingLineType;

  @ApiPropertyOptional({ description: 'Order line invoiced', type: String, nullable: true })
  purchaseOrderItemId: string | null;

  @ApiPropertyOptional({ description: 'Purchase order of that line', type: String, nullable: true })
  purchaseOrderId: string | null;

  @ApiPropertyOptional({ description: 'Purchase order number', type: String, nullable: true })
  poNumber: string | null;

  @ApiPropertyOptional({ description: 'Receipt item invoiced', type: String, nullable: true })
  goodsReceiptItemId: string | null;

  @ApiPropertyOptional({ description: 'Goods receipt of that item', type: String, nullable: true })
  goodsReceiptId: string | null;

  @ApiPropertyOptional({ description: 'Goods receipt number', type: String, nullable: true })
  grNumber: string | null;

  @ApiProperty({ description: 'Whether the line bills goods that are not received yet' })
  isAwaitingGoods: boolean;

  @ApiProperty({ description: 'Whether what it bills of goods not received is refused and not owed' })
  isRefused: boolean;

  @ApiPropertyOptional({ description: 'Receipt lot invoiced', type: String, nullable: true })
  goodsReceiptLotId: string | null;

  @ApiPropertyOptional({
    description: 'What a goods receipt took of a delivery cost, which a DELIVERY_COST line settles',
    type: String,
    nullable: true,
  })
  deliveryCostReceiptId: string | null;

  @ApiPropertyOptional({
    description: 'What a DELIVERY_COST or IMPORT_COST line settles: freight, insurance or customs',
    enum: Object.values(DeliveryCostCategoryValues),
    nullable: true,
  })
  deliveryCostCategory: DeliveryCostCategory | null;

  @ApiPropertyOptional({
    description: 'Cost of an import consignment an IMPORT_COST line settles',
    type: String,
    nullable: true,
  })
  importConsignmentCostId: string | null;

  @ApiPropertyOptional({
    description: 'Customs declaration whose duty a DUTY_REIMBURSEMENT line asks back',
    type: String,
    nullable: true,
  })
  customsDeclarationId: string | null;

  @ApiPropertyOptional({ description: 'Import consignment of that cost or duty', type: String, nullable: true })
  importConsignmentId: string | null;

  @ApiPropertyOptional({ description: 'Number of that import consignment', type: String, nullable: true })
  importConsignmentNumber: string | null;

  @ApiPropertyOptional({ description: 'Number of that customs declaration', type: String, nullable: true })
  declarationNumber: string | null;

  @ApiPropertyOptional({ description: "Batch number, the receipt lot's", type: String, nullable: true })
  lotNumber: string | null;

  @ApiPropertyOptional({ description: "Batch expiry date, the receipt lot's", type: String, nullable: true })
  expiryDate: string | null;

  @ApiProperty({
    type: CurrencyAmountDto,
    description: "The receipt lot's MRP in the legal entity's currency; zero when none",
  })
  mrp: CurrencyAmountDto;

  @ApiPropertyOptional({ description: 'Inventory item ID', type: String, nullable: true })
  inventoryItemId: string | null;

  @ApiPropertyOptional({ description: 'Inventory item name', type: String, nullable: true })
  inventoryItemName: string | null;

  @ApiPropertyOptional({ description: "Order line's unit", type: String, nullable: true })
  uomId: string | null;

  @ApiPropertyOptional({ description: "Symbol of the order line's unit", type: String, nullable: true })
  uomSymbol: string | null;

  @ApiPropertyOptional({ description: "Symbol of the item's primary unit", type: String, nullable: true })
  primaryUomSymbol: string | null;

  @ApiPropertyOptional({ description: "Quantity invoiced, in the order line's unit", type: Number, nullable: true })
  invoicedQty: number | null;

  @ApiPropertyOptional({
    description: "Quantity supplied free, in the order line's unit",
    type: Number,
    nullable: true,
  })
  freeQty: number | null;

  @ApiPropertyOptional({ description: "Quantity invoiced, in the item's primary unit", type: Number, nullable: true })
  invoicedPrimaryQty: number | null;

  @ApiPropertyOptional({
    description: "Quantity supplied free, in the item's primary unit",
    type: Number,
    nullable: true,
  })
  freePrimaryQty: number | null;

  @ApiPropertyOptional({ description: 'Line description', type: String, nullable: true })
  description: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Invoiced price per unit, or the charge amount' })
  unitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: () => ContentPriceResponseDto,
    description: 'What the price charges for the content; null for a price of the goods themselves',
    nullable: true,
  })
  contentPrice: ContentPriceResponseDto | null;

  @ApiPropertyOptional({
    description: 'How much content the goods hold, for a price of the content',
    type: Number,
    nullable: true,
  })
  contentQty: number | null;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Discount on the line' })
  discountAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Tax on the line' })
  taxAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Invoiced × unit price − discount + tax' })
  lineTotal: CurrencyAmountDto;

  @ApiProperty({
    type: CurrencyAmountDto,
    description: "Final-cost difference on the stock already consumed when posted, in the legal entity's currency",
  })
  varianceAmount: CurrencyAmountDto;

  @ApiProperty({ type: [SupplierBillingHoldResponseDto], description: "The line's holds, every status" })
  holds: SupplierBillingHoldResponseDto[];
}

export class SupplierBillingResponseDto {
  @ApiProperty({ description: 'Invoice ID' })
  id: string;

  @ApiProperty({ description: 'Legal entity ID' })
  legalEntityId: string;

  @ApiProperty({ description: 'Site the invoiced stock was received at' })
  siteId: string;

  @ApiProperty({ description: 'Site name' })
  siteName: string;

  @ApiProperty({ description: 'Site code' })
  siteCode: string;

  @ApiProperty({ description: 'Supplier ID' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({ description: 'Numbers of the purchase orders its lines invoice', type: [String] })
  poNumbers: string[];

  @ApiProperty({
    type: [PurchaseReferenceResponseDto],
    description: 'Purchases whose allocations are scheduled on the purchase order lines its lines invoice',
  })
  purchases: PurchaseReferenceResponseDto[];

  @ApiProperty({
    description: 'Whether it is a Receive with Invoice, edited, posted and discarded only through its purchases',
  })
  isReceiveWithInvoice: boolean;

  @ApiProperty({
    description:
      "Invoice and credit note are the supplier's; a debit note is ours against their invoice; a down payment request asks for an advance on a PO",
    enum: SUPPLIER_BILLING_DOCUMENT_TYPES,
  })
  documentType: SupplierBillingDocumentType;

  @ApiPropertyOptional({ description: 'The invoice a credit or debit note corrects', type: String, nullable: true })
  correctsBillingId: string | null;

  @ApiPropertyOptional({ description: 'The debit note a credit note settles', type: String, nullable: true })
  settlesBillingId: string | null;

  @ApiPropertyOptional({ description: 'The PO a down payment request is for', type: String, nullable: true })
  purchaseOrderId: string | null;

  @ApiProperty({ description: "The document's number: the supplier's, or ours on a debit note" })
  documentNumber: string;

  @ApiProperty({ description: 'Date on the document (YYYY-MM-DD)' })
  documentDate: string;

  @ApiProperty({ description: 'Date tax is determined on (YYYY-MM-DD)' })
  taxDate: string;

  @ApiProperty({
    description:
      "Entered from the supplier's document, self-invoiced, or made with the tax invoice of what another of our companies' sites shipped",
    enum: SUPPLIER_BILLING_SOURCES,
  })
  source: SupplierBillingSource;

  @ApiPropertyOptional({
    description: "The supplying legal entity's customer invoice an INTERCOMPANY invoice was made with; null otherwise",
    type: String,
    nullable: true,
  })
  customerBillingId: string | null;

  @ApiProperty({ description: "Invoice currency, one of the supplier's (ISO 4217)", example: 'INR' })
  currencyCode: string;

  @ApiProperty({
    description: "1 unit of the invoice currency in the legal entity's currency; 1 when the two are the same",
  })
  exchangeRate: ExchangeRatioDto;

  @ApiProperty({ description: "Payment term, from the supplier's enrollment at the site" })
  paymentTermId: string;

  @ApiPropertyOptional({ description: 'Payment term name', type: String, nullable: true })
  paymentTermName: string | null;

  @ApiProperty({ description: "Due date (YYYY-MM-DD), the term's last instalment from its baseline" })
  dueDate: string;

  @ApiProperty({ description: 'Draft, posted (stock costed) or cancelled', enum: SUPPLIER_BILLING_STATUSES })
  status: SupplierBillingStatus;

  @ApiProperty({ description: 'How much of the invoice is paid', enum: SUPPLIER_BILLING_PAYMENT_STATUSES })
  paymentStatus: SupplierBillingPaymentStatus;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Lines invoiced before discount and tax' })
  subtotal: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Discount over the lines' })
  discountAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Tax over the lines' })
  taxAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Invoice total' })
  totalAmount: CurrencyAmountDto;

  @ApiProperty({ description: 'Open holds that block payment' })
  openHoldCount: number;

  @ApiProperty({ description: 'Number of lines' })
  lineCount: number;

  @ApiPropertyOptional({ description: 'Internal notes', type: String, nullable: true })
  notes: string | null;

  @ApiPropertyOptional({ description: 'ISO timestamp of posting', type: String, nullable: true })
  postedAt: string | null;

  @ApiProperty({
    description: "Posted, with no open blocking hold and the supplier's payments not blocked",
  })
  isPayable: boolean;

  @ApiProperty({
    description:
      'Whether the header and lines can be edited (not cancelled, and not made with an intercompany customer invoice)',
  })
  canEdit: boolean;

  @ApiProperty({ description: 'Whether the invoice can be posted (a draft with lines)' })
  canPost: boolean;

  @ApiProperty({
    description: 'Whether the invoice can be cancelled; never one made with an intercompany customer invoice',
  })
  canCancel: boolean;

  @ApiProperty({ description: 'Whether the invoice can be deleted (a draft)' })
  canDelete: boolean;

  @ApiProperty({ description: 'ISO timestamp of creation' })
  createdAt: string;

  @ApiProperty({ description: 'ISO timestamp of last update' })
  updatedAt: string;
}

export class SupplierBillingDetailResponseDto extends SupplierBillingResponseDto {
  @ApiProperty({ type: [SupplierBillingLineResponseDto], description: 'Item and charge lines in entry order' })
  lines: SupplierBillingLineResponseDto[];

  @ApiProperty({ type: [SupplierBillingHoldResponseDto], description: 'Every hold of the invoice and its lines' })
  holds: SupplierBillingHoldResponseDto[];

  @ApiProperty({ type: CurrencyAmountDto, description: 'What it bills of goods not received that is refused' })
  refusedAmount: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Its total less what is refused' })
  payableAmount: CurrencyAmountDto;
}
