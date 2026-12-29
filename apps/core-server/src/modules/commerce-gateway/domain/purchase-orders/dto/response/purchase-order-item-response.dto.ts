import { PurchaseOrderLineControlsResponseDto } from '@commerce/purchases/dto/response/purchase-way-response.dto';
import { ContentPriceResponseDto } from '@commerce/uom/dto/response/content-price-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class PurchaseOrderItemPriceStepResponseDto {
  @ApiProperty() stepNumber: number;
  @ApiProperty({ description: 'ELEMENT for a price element, SUBTOTAL for a running total' }) kind: string;
  @ApiProperty() name: string;
  @ApiPropertyOptional({ nullable: true, description: 'What the step was taken of, in minor units' })
  basis: string | null;
  @ApiPropertyOptional({ nullable: true }) percent: number | null;
  @ApiPropertyOptional({ nullable: true, description: 'The amount per unit, in minor units' }) rate: string | null;
  @ApiProperty({ description: 'What the step came to, in minor units' }) value: string;
  @ApiProperty() isReplaced: boolean;
  @ApiProperty() isStatistical: boolean;
  @ApiProperty() isExcluded: boolean;
  @ApiProperty() isTax: boolean;
}

export class PurchaseOrderItemResponseDto extends PurchaseOrderLineControlsResponseDto {
  @ApiProperty({ description: 'Purchase order item ID' })
  id: string;

  @ApiProperty({ description: 'Purchase order ID' })
  purchaseOrderId: string;

  @ApiProperty({ description: 'Inventory item ID' })
  inventoryItemId: string;

  @ApiProperty({ description: 'Inventory item name' })
  inventoryItemName: string;

  @ApiProperty({ description: "The supplier's code for the item when it was ordered", nullable: true })
  supplierItemCode: string | null;

  @ApiProperty({
    description: "The supplier's name for the item when it was ordered; the order prints it instead of the item name",
    nullable: true,
  })
  supplierItemName: string | null;

  @ApiProperty({
    description: "The line's own expected delivery date (YYYY-MM-DD); always editable, deliveries keep their own",
  })
  expectedDeliveryDate: string;

  @ApiPropertyOptional({
    description:
      'The earliest needed-by date (YYYY-MM-DD) of the purchase items the line orders for; null when it orders for none with a date',
    type: String,
    nullable: true,
  })
  neededBy: string | null;

  @ApiProperty({ description: 'Numbers of the non-cancelled inbound deliveries the line is on', type: [String] })
  inboundDeliveryNumbers: string[];

  @ApiProperty({
    description: 'IDs of the non-cancelled inbound deliveries the line is on, in the order of inboundDeliveryNumbers',
    type: [String],
  })
  inboundDeliveryIds: string[];

  @ApiProperty({
    description: 'Expected dates of those deliveries (YYYY-MM-DD), in the order of inboundDeliveryNumbers',
    type: [String],
  })
  inboundDeliveryDates: string[];

  @ApiProperty({ description: 'Date tax is determined on for the line (YYYY-MM-DD)' })
  taxDate: string;

  @ApiProperty({ description: "True when the line has its own tax date instead of following the purchase order's" })
  isTaxDateOverridden: boolean;

  @ApiProperty({ description: 'True once a posted goods receipt or a posted supplier invoice counts the line' })
  isTaxDateLocked: boolean;

  @ApiPropertyOptional({
    description:
      "Why the order's site has blocked buying the item: the line may be lowered but not raised; null while it has not",
    type: String,
    nullable: true,
    example: 'Recalled batch',
  })
  purchasingBlockedReason: string | null;

  @ApiProperty({ description: 'Unit the line is ordered in' })
  uomId: string;

  @ApiProperty({ description: 'Symbol of the unit the line is ordered in' })
  orderUomSymbol: string;

  @ApiProperty({ description: 'How many decimals a quantity in the ordering unit may have', example: 0 })
  orderUomDecimals: number;

  @ApiPropertyOptional({ description: 'The MRP printed on what the line orders', type: String, nullable: true })
  mrpId: string | null;

  @ApiPropertyOptional({ type: () => CurrencyAmountDto, nullable: true })
  mrp: CurrencyAmountDto | null;

  @ApiProperty({ description: 'Ordered quantity in the line unit' })
  uomQty: number;

  @ApiProperty({ description: 'Free quantity the scheme gives on the whole ordered quantity, in the line unit' })
  expectedFreeQty: number;

  @ApiProperty({ description: 'Accepted on posted goods receipts, in the line unit' })
  receivedQty: number;

  @ApiProperty({ description: "Ordered quantity in the item's primary unit" })
  primaryUomQty: number;

  @ApiProperty({ description: "Expected free quantity in the item's primary unit" })
  expectedFreePrimaryQty: number;

  @ApiProperty({ description: "Accepted on posted goods receipts, in the item's primary unit" })
  receivedPrimaryQty: number;

  @ApiProperty({ description: "Rejected on posted goods receipts, in the item's primary unit" })
  rejectedPrimaryQty: number;

  @ApiProperty({ description: "Invoiced and free on posted supplier invoices, in the item's primary unit" })
  invoicedPrimaryQty: number;

  @ApiProperty({ description: "Returned to the supplier, in the item's primary unit" })
  returnedPrimaryQty: number;

  @ApiProperty({ description: "Cancelled when the order was marked delivery completed, in the item's primary unit" })
  cancelledPrimaryQty: number;

  @ApiProperty({ description: 'Ordered + free − cancelled, in primary units' })
  duePrimaryQty: number;

  @ApiProperty({ description: 'Whether nothing more is expected of the line; goods that still come can be received' })
  deliveryCompleted: boolean;

  @ApiProperty({ description: 'Whether no more invoices are expected of the line' })
  finalInvoice: boolean;

  @ApiProperty({ description: 'Due − received, never below 0 and 0 once its delivery is completed, in primary units' })
  openToReceivePrimaryQty: number;

  @ApiProperty({ description: 'Received − returned − invoiced, never below 0, in primary units' })
  openToInvoicePrimaryQty: number;

  @ApiProperty({ description: "Symbol of the item's primary unit" })
  primaryUomSymbol: string;

  @ApiProperty({ description: 'Line currency code (ISO 4217) — the PO currency' })
  currencyCode: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Unit price in the PO currency' })
  unitPrice: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: () => ContentPriceResponseDto,
    description: 'What the price charges for the content; null for a price of the goods themselves',
    nullable: true,
  })
  contentPrice: ContentPriceResponseDto | null;

  @ApiProperty({ description: 'Whether the unit price is an estimate the invoice replaces' })
  isEstimatedPrice: boolean;

  @ApiPropertyOptional({
    nullable: true,
    type: () => [PurchaseOrderItemPriceStepResponseDto],
    description:
      "The steps of the supplying company's pricing scheme that priced the line, for everything the order takes of its item; null when no catalog priced it",
  })
  priceSteps: PurchaseOrderItemPriceStepResponseDto[] | null;

  @ApiPropertyOptional({
    enum: ['PRICE_LIST', 'LAST_ORDER', 'QUOTATION', 'MANUAL', 'CATALOG'],
    nullable: true,
    description:
      "Where the unit price came from: the supplier's price in force, what the site last ordered the item at, a quotation line, entered by hand, or the supplying company's catalog; null when the line carries no price or it was not recorded",
  })
  priceSource: string | null;

  @ApiProperty({ type: CurrencyAmountDto, description: "Line total spread over the item's primary unit" })
  primaryUomUnitPrice: CurrencyAmountDto;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Line total in the PO currency' })
  totalPrice: CurrencyAmountDto;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    nullable: true,
    description:
      "The supplier item's own price when it is in another currency than the PO; unitPrice is its conversion",
  })
  sourceUnitPrice: CurrencyAmountDto | null;

  @ApiPropertyOptional({
    type: () => CurrencyAmountDto,
    description: "What the supplier quoted for the content in its own currency; null when that is the PO's or none was",
    nullable: true,
  })
  sourceContentUnitPrice: CurrencyAmountDto | null;

  @ApiPropertyOptional({ description: 'Free-goods scheme buy qty (e.g. 9 in "9+1").', nullable: true })
  schemeBuyQty: number | null;

  @ApiPropertyOptional({ description: 'Free-goods scheme free qty (e.g. 1 in "9+1").', nullable: true })
  schemeFreeQty: number | null;

  @ApiProperty({ description: 'Whether a free-goods scheme applies.' })
  hasScheme: boolean;
}
