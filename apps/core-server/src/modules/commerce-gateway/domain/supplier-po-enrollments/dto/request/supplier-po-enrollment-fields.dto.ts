import { PURCHASE_TYPES, type PurchaseType } from '@commerce/purchases/constants/purchase.constants';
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
      "Order currency new quotations and POs start in (ISO 4217); required, except left out for a stock transfer, which is kept in the supplying site's legal entity's currency",
    example: 'INR',
  })
  @IsOptional()
  @IsCurrencyCode()
  currencyCode?: string;

  @ApiPropertyOptional({
    type: [String],
    description:
      'Every currency the purchasing org orders from the supplier in, the order currency included; required, except left out for a stock transfer',
    example: ['INR', 'USD'],
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @IsCurrencyCode({ each: true })
  currencyCodes?: string[];

  @ApiPropertyOptional({
    description: 'Published payment term POs to the supplier carry; required, except null for STOCK_TRANSFER',
    nullable: true,
  })
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUUID('7')
  paymentTermId?: string | null;

  @ApiProperty({
    description: 'The documents purchases from the supplier go through; see select-api/purchase-types',
    enum: PURCHASE_TYPES,
    example: 'STANDARD',
  })
  @IsIn(PURCHASE_TYPES)
  purchaseType: PurchaseType;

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
      'Amount an invoice line may exceed its expected amount before it is held, in the order currency; required, except left out for a stock transfer',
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

  @ApiProperty({ description: 'Whether the supplier must confirm each PO' })
  @IsBoolean()
  confirmationRequired: boolean;
}
