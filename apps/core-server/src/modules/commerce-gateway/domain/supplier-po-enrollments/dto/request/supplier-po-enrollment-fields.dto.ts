import {
  type PurchaseConfirmation,
  PurchaseConfirmationValues,
  type PurchaseInvoiceMatching,
  PurchaseInvoiceMatchingValues,
  type PurchaseInvoicing,
  PurchaseInvoicingValues,
  type PurchaseOrdering,
  PurchaseOrderingValues,
} from '@commerce/purchases/constants/purchase-controls.constants';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency, IsCurrencyCode } from '@vritti/api-sdk/money';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

export class SupplierPoEnrollmentFieldsDto {
  @ApiPropertyOptional({
    description:
      "Order currency new quotations and POs start in (ISO 4217); required, except left out for one of our own sites, which is kept in the supplying site's legal entity's currency",
    example: 'INR',
  })
  @IsOptional()
  @IsCurrencyCode()
  currencyCode?: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Every currency the purchasing org orders from the supplier in, the order currency included; required, except left out for one of our own sites',
    example: ['INR', 'USD'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsCurrencyCode({ each: true })
  currencyCodes?: string[];

  @ApiProperty({
    description:
      'Published payment term orders to the supplier carry. From one of our own sites only the orders of another company carry it, and a receiving site may have its own instead',
  })
  @IsUUID('7')
  paymentTermId: string;

  @ApiPropertyOptional({
    description:
      'What the supplier sends before the goods: nothing, a confirmation of the order, or an announcement of each shipment. Required, except left out for one of our own sites; NONE when goods may arrive with no order',
    enum: PurchaseConfirmationValues,
  })
  @IsOptional()
  @IsIn(Object.values(PurchaseConfirmationValues))
  confirmation?: PurchaseConfirmation;

  @ApiPropertyOptional({
    description:
      'How the invoice comes: from the supplier after the goods, with the goods, or drafted by us from each receipt (evaluated receipt settlement). Required, except left out for one of our own sites',
    enum: PurchaseInvoicingValues,
  })
  @IsOptional()
  @IsIn(Object.values(PurchaseInvoicingValues))
  invoicing?: PurchaseInvoicing;

  @ApiPropertyOptional({
    description:
      'Whether goods are always ordered first or may be received with no order, the order made behind them. Required, except left out for one of our own sites',
    enum: PurchaseOrderingValues,
  })
  @IsOptional()
  @IsIn(Object.values(PurchaseOrderingValues))
  ordering?: PurchaseOrdering;

  @ApiPropertyOptional({
    description:
      'What each order line starts matching its supplier invoice to: the goods received (the default), or the order, so the invoice may come before the goods',
    enum: PurchaseInvoiceMatchingValues,
  })
  @IsOptional()
  @IsIn(Object.values(PurchaseInvoiceMatchingValues))
  invoiceMatching?: PurchaseInvoiceMatching;

  @ApiPropertyOptional({
    description: 'Percent less than ordered that still completes a delivery; each order line starts with it',
    minimum: 0,
    maximum: 100,
    type: Number,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  underDeliveryTolerancePct?: number;

  @ApiPropertyOptional({
    description: 'Percent more than ordered that is accepted; each order line starts with it',
    minimum: 0,
    maximum: 999,
    type: Number,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999)
  overDeliveryTolerancePct?: number;

  @ApiPropertyOptional({ description: 'Whether any quantity over what is ordered is accepted' })
  @IsOptional()
  @IsBoolean()
  unlimitedOverDelivery?: boolean;

  @ApiProperty({ description: "Whether the supplier's purchases need approval before release" })
  @IsBoolean()
  approvalEnabled: boolean;

  @ApiProperty({ type: [String], description: 'Users any one of whom approves; required when approval is on' })
  @IsArray()
  @IsUUID('7', { each: true })
  approverUserIds: string[];

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: 'Total from which approval is needed, in the order currency; null or zero means every purchase',
    nullable: true,
  })
  @ValidateIf((_, value) => value !== null)
  @IsCurrency()
  approvalThreshold: CurrencyAmountDto | null;

  @ApiProperty({ description: 'Whether receipts go through quality check' })
  @IsBoolean()
  qualityCheckEnabled: boolean;

  @ApiProperty({ description: 'Percent an invoice price may exceed the ordered price before it is held', example: 2 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999.99)
  priceTolerancePct: number;

  @ApiPropertyOptional({
    description:
      'Percent an invoice price may differ from an estimated ordered price before it is held; null never holds an estimated price',
    example: 20,
    type: Number,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999.99)
  estimatedPriceTolerancePct?: number | null;

  @ApiProperty({ description: 'Percent an invoice quantity may exceed the received quantity before it is held' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(999.99)
  qtyTolerancePct: number;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description:
      'Amount an invoice line may exceed its expected amount before it is held, in the order currency; required, except left out for one of our own sites',
  })
  @IsOptional()
  @IsCurrency()
  amountTolerance?: CurrencyAmountDto;

  @ApiPropertyOptional({
    description:
      "Order contact: the person's party ID, an active contact of the supplier company; the server keeps the contact link",
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  orderPersonId?: string | null;

  @ApiPropertyOptional({
    description: 'Email communication POs go to, belonging to the supplier company or to the chosen order contact',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  orderEmailCommunicationId?: string | null;

  @ApiPropertyOptional({
    description: 'Phone communication for orders, belonging to the supplier company or to the chosen order contact',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  orderPhoneCommunicationId?: string | null;

  @ApiPropertyOptional({
    description: "Address orders are sent to: one of the supplier company's active addresses",
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  orderAddressId?: string | null;

  @ApiPropertyOptional({ description: 'Incoterms rule (three letters)', example: 'FOB', nullable: true })
  @IsOptional()
  @IsString()
  @Length(3, 3)
  incoterms?: string | null;

  @ApiPropertyOptional({ description: 'Named place of the Incoterms rule', example: 'Mumbai', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  incotermsPlace?: string | null;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: 'Least a PO to the supplier may total, in the order currency',
    nullable: true,
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsCurrency()
  minOrderValue?: CurrencyAmountDto | null;
}
