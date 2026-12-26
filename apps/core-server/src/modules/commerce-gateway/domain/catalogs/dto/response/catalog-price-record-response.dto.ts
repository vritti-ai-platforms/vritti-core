import {
  PRICE_CALCULATIONS,
  PRICE_ELEMENT_KINDS,
  PRICE_SCALE_BASES,
  PRICE_SCALE_TYPES,
} from '@commerce/pricing/dto/request/create-price-element.dto';
import { PRICE_KEY_FIELDS } from '@commerce/pricing/dto/request/price-search-step.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class CatalogPriceRecordScaleResponseDto {
  @ApiPropertyOptional({ nullable: true, example: 10 }) scaleQuantity: number | null;
  @ApiPropertyOptional({ nullable: true, type: CurrencyAmountDto }) scaleValue: CurrencyAmountDto | null;
  @ApiPropertyOptional({ nullable: true, type: CurrencyAmountDto }) amount: CurrencyAmountDto | null;
  @ApiPropertyOptional({ nullable: true }) percent: number | null;
}

export class CatalogPriceRecordResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() catalogId: string;
  @ApiProperty() priceElementId: string;
  @ApiProperty() priceElementName: string;
  @ApiProperty({ enum: PRICE_ELEMENT_KINDS }) priceElementKind: (typeof PRICE_ELEMENT_KINDS)[number];
  @ApiProperty({ enum: PRICE_CALCULATIONS }) priceElementCalculation: (typeof PRICE_CALCULATIONS)[number];
  @ApiProperty({ enum: PRICE_SCALE_BASES }) priceElementScaleBasis: (typeof PRICE_SCALE_BASES)[number];
  @ApiPropertyOptional({ nullable: true, enum: PRICE_SCALE_TYPES })
  priceElementScaleType: (typeof PRICE_SCALE_TYPES)[number] | null;
  @ApiProperty({ enum: PRICE_KEY_FIELDS, isArray: true, description: 'The fields the record is keyed by' })
  keyFields: (typeof PRICE_KEY_FIELDS)[number][];
  @ApiPropertyOptional({ nullable: true }) partyId: string | null;
  @ApiPropertyOptional({ nullable: true }) partyName: string | null;
  @ApiPropertyOptional({ nullable: true }) siteId: string | null;
  @ApiPropertyOptional({ nullable: true }) siteName: string | null;
  @ApiPropertyOptional({ nullable: true }) priceListId: string | null;
  @ApiPropertyOptional({ nullable: true }) priceListName: string | null;
  @ApiPropertyOptional({ nullable: true }) offeringVariantId: string | null;
  @ApiPropertyOptional({ nullable: true }) variantCode: string | null;
  @ApiPropertyOptional({ nullable: true }) offeringName: string | null;
  @ApiPropertyOptional({ nullable: true }) categoryId: string | null;
  @ApiPropertyOptional({ nullable: true }) categoryName: string | null;
  @ApiPropertyOptional({ nullable: true }) taxClassId: string | null;
  @ApiPropertyOptional({ nullable: true }) taxClassName: string | null;
  @ApiPropertyOptional({ nullable: true }) departureCountryCode: string | null;
  @ApiPropertyOptional({ nullable: true }) departureRegion: string | null;
  @ApiPropertyOptional({ nullable: true }) destinationCountryCode: string | null;
  @ApiPropertyOptional({ nullable: true }) destinationRegion: string | null;
  @ApiPropertyOptional({ nullable: true, type: CurrencyAmountDto }) amount: CurrencyAmountDto | null;
  @ApiPropertyOptional({ nullable: true }) percent: number | null;
  @ApiProperty({ description: 'How many of the unit an amount is for', example: 1 }) perQuantity: number;
  @ApiPropertyOptional({ nullable: true, description: 'The unit an amount is for; null for a percent' })
  uomId: string | null;
  @ApiPropertyOptional({ nullable: true }) uomSymbol: string | null;
  @ApiPropertyOptional({ nullable: true, description: 'The unit the scale quantities are in' })
  scaleUomId: string | null;
  @ApiPropertyOptional({ nullable: true }) scaleUomSymbol: string | null;
  @ApiPropertyOptional({ nullable: true, enum: PRICE_SCALE_TYPES })
  scaleType: (typeof PRICE_SCALE_TYPES)[number] | null;
  @ApiProperty({
    type: [CatalogPriceRecordScaleResponseDto],
    description: "From the smallest quantity up; below the first, the record's own value applies",
  })
  scales: CatalogPriceRecordScaleResponseDto[];
  @ApiProperty({ example: '2027-01-01' }) validFrom: string;
  @ApiPropertyOptional({ nullable: true }) validTo: string | null;
}
