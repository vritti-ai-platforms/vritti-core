import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class CatalogListingFacetValueDto {
  @ApiProperty() code: string;
  @ApiProperty() value: string;
}

export class CatalogListingFacetDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty({ type: [CatalogListingFacetValueDto] }) values: CatalogListingFacetValueDto[];
}

export class CatalogListingResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() catalogId: string;
  @ApiProperty() offeringVariantId: string;
  @ApiProperty() code: string;
  @ApiProperty() offeringName: string;
  @ApiProperty({ type: [CatalogListingFacetDto] }) dimensions: CatalogListingFacetDto[];
  @ApiPropertyOptional({ nullable: true }) inventoryItemMrpId: string | null;
  @ApiPropertyOptional({ nullable: true, type: CurrencyAmountDto }) mrp: CurrencyAmountDto | null;
  @ApiPropertyOptional({ nullable: true }) deliveringSiteId: string | null;
  @ApiPropertyOptional({ nullable: true }) deliveringSiteName: string | null;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ description: 'False when the listing, its variant or its offering is switched off' })
  isSellable: boolean;
}
