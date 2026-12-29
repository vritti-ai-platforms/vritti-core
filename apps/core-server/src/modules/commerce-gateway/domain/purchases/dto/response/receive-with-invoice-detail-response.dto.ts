import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import { SupplierBillingHoldResponseDto } from '@commerce/supplier-billing/dto/response/supplier-billing-response.dto';
import { BatchSizeDto } from '@commerce/uom/dto/request/batch-size.dto';
import { ContentPriceResponseDto } from '@commerce/uom/dto/response/content-price-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import { PurchaseReferenceResponseDto } from './purchase-reference-response.dto';

export const RECEIVE_WITH_INVOICE_STATUSES = ['DRAFT', 'POSTED'] as const;
export type ReceiveWithInvoiceStatus = (typeof RECEIVE_WITH_INVOICE_STATUSES)[number];

export class ReceiveWithInvoiceGoodsReceiptResponseDto {
  @ApiProperty({ description: 'Goods receipt ID' })
  id: string;

  @ApiProperty({ description: 'GR number', example: 'GR-202611-0001' })
  grNumber: string;
}

export class ReceiveWithInvoiceLineResponseDto {
  @ApiPropertyOptional({
    description: 'Direct purchase allocation the line receives and invoices; null for a line of an ordered PO',
    type: String,
    nullable: true,
  })
  allocationId: string | null;

  @ApiProperty({ description: 'Purchase order line the line receives and invoices' })
  purchaseOrderItemId: string;

  @ApiPropertyOptional({
    description: 'Purchase the allocation belongs to; null for a line of an ordered PO',
    type: String,
    nullable: true,
  })
  purchaseId: string | null;

  @ApiPropertyOptional({
    description: 'Number of that purchase',
    type: String,
    nullable: true,
    example: 'PUR-202611-0001',
  })
  purchaseNumber: string | null;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Inventory item name' })
  inventoryItemName: string;

  @ApiProperty({ description: "Symbol of the order line's unit" })
  uomSymbol: string;

  @ApiProperty({ description: 'Whether a batch number and expiry are required' })
  isLotTracked: boolean;

  @ApiProperty({ description: "Quantity invoiced, in the order line's unit" })
  quantity: number;

  @ApiProperty({ description: "Quantity supplied free, in the order line's unit" })
  freeQty: number;

  @ApiProperty({ type: () => CurrencyAmountDto, description: 'Invoiced price per unit, in the invoice currency' })
  unitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: () => ContentPriceResponseDto,
    description: 'What the price charges for the content; null for a price of the goods themselves',
    nullable: true,
  })
  contentPrice: ContentPriceResponseDto | null;

  @ApiPropertyOptional({
    description: 'How much content the line is charged for, for a price of the content',
    type: Number,
    nullable: true,
  })
  contentQty: number | null;

  @ApiProperty({ type: () => CurrencyAmountDto, description: 'Discount on the line; zero when none' })
  discountAmount: CurrencyAmountDto;

  @ApiProperty({ type: () => CurrencyAmountDto, description: 'Tax on the line; zero when none' })
  taxAmount: CurrencyAmountDto;

  @ApiPropertyOptional({ type: String, description: 'Batch number', nullable: true })
  lotNumber: string | null;

  @ApiPropertyOptional({ type: String, description: 'Batch expiry date (YYYY-MM-DD)', nullable: true })
  expiryDate: string | null;

  @ApiPropertyOptional({ type: String, description: 'Batch manufacturing date (YYYY-MM-DD)', nullable: true })
  manufacturingDate: string | null;

  @ApiProperty({
    type: () => CurrencyAmountDto,
    description: "Printed MRP, in the legal entity's currency; zero when none",
  })
  mrp: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: () => BatchSizeDto,
    description: 'What the batch was measured at; null for an item whose sizes are all fixed',
    nullable: true,
  })
  size: BatchSizeDto | null;

  @ApiPropertyOptional({ type: String, description: 'Site location the goods are put at', nullable: true })
  locationId: string | null;
}

export class ReceiveWithInvoiceDetailResponseDto {
  @ApiProperty({ description: 'Supplier invoice ID of the Receive with Invoice' })
  supplierBillingId: string;

  @ApiProperty({ description: 'Draft until posted', enum: RECEIVE_WITH_INVOICE_STATUSES })
  status: ReceiveWithInvoiceStatus;

  @ApiProperty({ description: 'Site the goods were received at' })
  siteId: string;

  @ApiPropertyOptional({
    description: 'Purchasing organization its orders buy through',
    type: String,
    nullable: true,
  })
  purchasingOrganizationId: string | null;

  @ApiProperty({ description: 'Supplier whose invoice it is' })
  supplierId: string;

  @ApiProperty({ description: 'Supplier name' })
  supplierName: string;

  @ApiProperty({ description: "The supplier's invoice number" })
  documentNumber: string;

  @ApiProperty({ description: 'Date on the invoice (YYYY-MM-DD)' })
  documentDate: string;

  @ApiPropertyOptional({ type: String, description: 'Date tax is determined on (YYYY-MM-DD)', nullable: true })
  taxDate: string | null;

  @ApiProperty({ description: 'Invoice currency (ISO 4217)', example: 'INR' })
  currencyCode: string;

  @ApiPropertyOptional({
    type: () => ExchangeRatioDto,
    description: "1 unit of the invoice currency in the legal entity's currency",
    nullable: true,
  })
  exchangeRate: ExchangeRatioDto | null;

  @ApiProperty({ description: 'When the goods were received' })
  receivedDate: string;

  @ApiProperty({ description: 'Site location the lines are put at unless they name their own' })
  defaultLocationId: string;

  @ApiPropertyOptional({
    type: String,
    description: "Number on the supplier's delivery note",
    nullable: true,
  })
  supplierDeliveryNoteNumber: string | null;

  @ApiPropertyOptional({ type: String, description: 'Internal notes', nullable: true })
  notes: string | null;

  @ApiProperty({ type: [ReceiveWithInvoiceLineResponseDto], description: 'Invoiced lines' })
  lines: ReceiveWithInvoiceLineResponseDto[];

  @ApiProperty({
    type: [PurchaseReferenceResponseDto],
    description: 'Purchases the Receive with Invoice receives and invoices',
  })
  purchases: PurchaseReferenceResponseDto[];

  @ApiProperty({
    type: [ReceiveWithInvoiceGoodsReceiptResponseDto],
    description: 'The draft or posted goods receipts of the Receive with Invoice',
  })
  goodsReceipts: ReceiveWithInvoiceGoodsReceiptResponseDto[];

  @ApiProperty({
    type: [SupplierBillingHoldResponseDto],
    description: 'Holds computed when the Receive with Invoice was posted',
  })
  holds: SupplierBillingHoldResponseDto[];
}
