import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsDateString, IsNumber, IsOptional, IsUUID, Max, Min } from 'class-validator';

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

  @ApiProperty({ example: '2027-01-01' })
  @IsDateString({ strict: true })
  validFrom: string;

  @ApiPropertyOptional({ example: '2027-12-31', description: 'Left out, the record has no end' })
  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string;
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

  @ApiProperty({ example: '2027-01-01' })
  @IsDateString({ strict: true })
  validFrom: string;

  @ApiPropertyOptional({ example: '2027-12-31' })
  @IsOptional()
  @IsDateString({ strict: true })
  validTo?: string;
}
