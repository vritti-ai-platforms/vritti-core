import { PRICE_SCALE_TYPES } from '@commerce/pricing/dto/request/create-price-element.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class PriceRecordScaleDto {
  @ApiPropertyOptional({
    description: "For an element scaled by quantity: the quantity, in the record's scale unit, the scale applies at",
    example: 10,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  @Max(999999999.999)
  scaleQuantity?: number;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: "For an element scaled by value: the value, in the catalog's currency, the scale applies at",
  })
  @IsOptional()
  @IsCurrency()
  scaleValue?: CurrencyAmountDto;

  @ApiPropertyOptional({ type: CurrencyAmountDto, description: 'For an element that is an amount per unit' })
  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @ApiPropertyOptional({ description: 'For an element that is a percent', example: 8 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0.0001)
  @Max(1000)
  percent?: number;
}

export class CreateCatalogPriceRecordDto {
  @ApiProperty({ description: "A price element on a step of the catalog's pricing scheme that is read from records" })
  @IsUUID('7')
  priceElementId: string;

  @ApiPropertyOptional({
    description: 'For one customer. At most one of partyId, siteId, priceListId; none means everyone',
  })
  @IsOptional()
  @IsUUID('7')
  partyId?: string;

  @ApiPropertyOptional({ description: 'For one delivering site' })
  @IsOptional()
  @IsUUID('7')
  siteId?: string;

  @ApiPropertyOptional({ description: 'For one price list' })
  @IsOptional()
  @IsUUID('7')
  priceListId?: string;

  @ApiPropertyOptional({
    description: 'For one item. At most one of offeringVariantId, categoryId; none means everything',
  })
  @IsOptional()
  @IsUUID('7')
  offeringVariantId?: string;

  @ApiPropertyOptional({ description: 'For one category and the categories beneath it' })
  @IsOptional()
  @IsUUID('7')
  categoryId?: string;

  @ApiPropertyOptional({ description: 'For items of one tax class' })
  @IsOptional()
  @IsUUID('7')
  taxClassId?: string;

  @ApiPropertyOptional({
    type: CurrencyAmountDto,
    description: "For an element that is an amount per unit, in the catalog's currency",
  })
  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @ApiPropertyOptional({ description: 'For an element that is a percent', example: 18 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0.0001)
  @Max(1000)
  percent?: number;

  @ApiPropertyOptional({
    description:
      'The unit an amount is for: a unit of quantity, or of the organization’s weights or volumes where the element is an amount per weight or volume; left out with a percent or a fixed amount',
  })
  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @ApiPropertyOptional({ description: 'How many of the unit the amount is for; required with amount', example: 1 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  @Max(999999999.999)
  perQuantity?: number;

  @ApiPropertyOptional({
    description:
      'The unit the scales are counted in: of quantity, weight or volume as the element is scaled; required when the record has scales that are not by value',
  })
  @IsOptional()
  @IsUUID('7')
  scaleUomId?: string;

  @ApiPropertyOptional({
    enum: PRICE_SCALE_TYPES,
    description: 'How the scales are read; required when the record has scales and its element leaves it open',
  })
  @IsOptional()
  @IsIn(PRICE_SCALE_TYPES)
  scaleType?: (typeof PRICE_SCALE_TYPES)[number];

  @ApiProperty({ example: '2027-01-01' })
  @IsDateString({ strict: true })
  validFrom: string;

  @ApiPropertyOptional({ example: '2027-12-31', description: 'Left out, the record has no end' })
  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string;

  @ApiProperty({
    type: [PriceRecordScaleDto],
    description:
      "The record's value from a quantity up, for an element scaled by quantity; below the first, the record's own value applies. Empty for none",
  })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PriceRecordScaleDto)
  scales: PriceRecordScaleDto[];
}

export class UpdateCatalogPriceRecordDto {
  @ApiPropertyOptional({ type: CurrencyAmountDto })
  @IsOptional()
  @IsCurrency()
  amount?: CurrencyAmountDto;

  @ApiPropertyOptional({ example: 18 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0.0001)
  @Max(1000)
  percent?: number;

  @ApiPropertyOptional({
    description:
      'The unit an amount is for: a unit of quantity, or of the organization’s weights or volumes where the element is an amount per weight or volume; left out with a percent or a fixed amount',
  })
  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @ApiPropertyOptional({ description: 'How many of the unit the amount is for; required with amount', example: 1 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  @Max(999999999.999)
  perQuantity?: number;

  @ApiPropertyOptional({
    description:
      'The unit the scales are counted in: of quantity, weight or volume as the element is scaled; required when the record has scales that are not by value',
  })
  @IsOptional()
  @IsUUID('7')
  scaleUomId?: string;

  @ApiPropertyOptional({
    enum: PRICE_SCALE_TYPES,
    description: 'How the scales are read; required when the record has scales and its element leaves it open',
  })
  @IsOptional()
  @IsIn(PRICE_SCALE_TYPES)
  scaleType?: (typeof PRICE_SCALE_TYPES)[number];

  @ApiProperty({ example: '2027-01-01' })
  @IsDateString({ strict: true })
  validFrom: string;

  @ApiPropertyOptional({ example: '2027-12-31' })
  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string;

  @ApiProperty({
    type: [PriceRecordScaleDto],
    description:
      "The record's value from a quantity up, for an element scaled by quantity; below the first, the record's own value applies. Empty for none",
  })
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PriceRecordScaleDto)
  scales: PriceRecordScaleDto[];
}
