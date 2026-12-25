import { PRICE_CALCULATIONS, PRICE_ELEMENT_KINDS } from '@commerce/pricing/dto/request/create-price-element.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class CatalogPriceRecordResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() catalogId: string;
  @ApiProperty() priceElementId: string;
  @ApiProperty() priceElementName: string;
  @ApiProperty({ enum: PRICE_ELEMENT_KINDS }) priceElementKind: (typeof PRICE_ELEMENT_KINDS)[number];
  @ApiProperty({ enum: PRICE_CALCULATIONS }) priceElementCalculation: (typeof PRICE_CALCULATIONS)[number];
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
  @ApiPropertyOptional({ nullable: true, type: CurrencyAmountDto }) amount: CurrencyAmountDto | null;
  @ApiPropertyOptional({ nullable: true }) percent: number | null;
  @ApiProperty({ example: '2027-01-01' }) validFrom: string;
  @ApiPropertyOptional({ nullable: true }) validTo: string | null;
}
