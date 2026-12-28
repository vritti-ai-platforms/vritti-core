import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { PurchaseExchangeRateDto } from './purchase-exchange-rate.dto';

export class DirectReceiptLineDto {
  @ApiProperty({ description: "A released allocation of the supplier's at the site (see direct-receipts/open-lines)" })
  @IsUUID('7')
  allocationId: string;

  @ApiPropertyOptional({
    description: "Quantity received, in the allocation's unit; send this or primaryQty",
    example: 10,
  })
  @ValidateIf((line: DirectReceiptLineDto) => line.primaryQty === undefined)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  uomQty?: number;

  @ApiPropertyOptional({
    description: "Quantity received, in the item's primary unit; send this or uomQty",
    example: 100,
  })
  @ValidateIf((line: DirectReceiptLineDto) => line.uomQty === undefined)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  primaryQty?: number;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: "Price per unit; required when the allocation is unpriced, the allocation's price otherwise",
  })
  @IsOptional()
  @IsCurrency()
  unitPrice?: CurrencyAmountDto;

  @ApiPropertyOptional({
    description:
      'Whether the price, breaks included, is for what the goods hold (a kilogram of fat) instead of the goods themselves; only for an item with a unit measuring its content',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  pricedByContent?: boolean;
}

export class CreateDirectReceiptDto {
  @ApiProperty({
    description:
      "A purchasing organization serving the site; the receipt takes its purchases' allocations and the supplier's terms there",
  })
  @IsUUID('7')
  purchasingOrganizationId: string;

  @ApiProperty({ description: 'Supplier who delivered the goods' })
  @IsUUID('7')
  supplierId: string;

  @ApiProperty({ description: 'When the goods were received (ISO string)', example: '2026-11-23T10:30:00.000Z' })
  @IsDateString()
  receivedDate: string;

  @Trim()
  @ApiPropertyOptional({
    description: "Number on the supplier's delivery note",
    nullable: true,
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  supplierDeliveryNoteNumber?: string | null;

  @ApiPropertyOptional({ description: "Date on the supplier's delivery note (YYYY-MM-DD)", nullable: true })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'supplierDeliveryNoteDate must be YYYY-MM-DD' })
  supplierDeliveryNoteDate?: string | null;

  @ApiPropertyOptional({
    type: [PurchaseExchangeRateDto],
    description: "Rates for the lines priced in a currency other than the legal entity's, one per currency",
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique((rate: PurchaseExchangeRateDto) => rate.currencyCode)
  @ValidateNested({ each: true })
  @Type(() => PurchaseExchangeRateDto)
  exchangeRates?: PurchaseExchangeRateDto[];

  @ApiProperty({
    type: [DirectReceiptLineDto],
    description: 'What was received, one line per allocation; may span several purchases',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique((line: DirectReceiptLineDto) => line.allocationId)
  @ValidateNested({ each: true })
  @Type(() => DirectReceiptLineDto)
  lines: DirectReceiptLineDto[];
}
