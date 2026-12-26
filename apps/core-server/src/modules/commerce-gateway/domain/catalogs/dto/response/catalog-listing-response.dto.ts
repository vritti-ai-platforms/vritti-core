import { VariantPropertyResponseDto } from '@commerce/offerings/dto/response/variant-property-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class CatalogListingResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() catalogId: string;
  @ApiProperty() offeringVariantId: string;
  @ApiProperty() code: string;
  @ApiProperty() offeringName: string;
  @ApiProperty({ type: [VariantPropertyResponseDto] }) properties: VariantPropertyResponseDto[];
  @ApiPropertyOptional({ nullable: true }) inventoryItemMrpId: string | null;
  @ApiPropertyOptional({ nullable: true, type: CurrencyAmountDto }) mrp: CurrencyAmountDto | null;
  @ApiPropertyOptional({ nullable: true }) deliveringSiteId: string | null;
  @ApiPropertyOptional({ nullable: true }) deliveringSiteName: string | null;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ description: 'False when the listing, its variant or its offering is switched off' })
  isSellable: boolean;
}
