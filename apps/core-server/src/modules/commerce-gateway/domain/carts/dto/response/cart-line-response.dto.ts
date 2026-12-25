import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TableResponseDto, type TableState } from '@vritti/api-sdk/data-table';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class CartLineFacetValueDto {
  @ApiProperty() code: string;
  @ApiProperty() value: string;
}

export class CartLineFacetDto {
  @ApiProperty() code: string;
  @ApiProperty() label: string;
  @ApiProperty({ type: [CartLineFacetValueDto] }) values: CartLineFacetValueDto[];
}

export class CartLineResponseDto {
  @ApiProperty() id: string;
  @ApiPropertyOptional({ nullable: true, description: 'Empty once the catalog stops listing the product' })
  catalogListingId: string | null;
  @ApiProperty() offeringVariantId: string;
  @ApiProperty() quantity: number;
  @ApiProperty() name: string;
  @ApiProperty() code: string;
  @ApiProperty({ type: [CartLineFacetDto] }) dimensions: CartLineFacetDto[];
  @ApiProperty({ type: [CartLineFacetDto] }) attributes: CartLineFacetDto[];
  @ApiPropertyOptional({ nullable: true, description: 'The site this line ships from' })
  deliveringSiteId: string | null;
  @ApiPropertyOptional({ nullable: true }) deliveringSiteName: string | null;
  @ApiPropertyOptional({ nullable: true, type: CurrencyAmountDto }) unitPrice: CurrencyAmountDto | null;
  @ApiPropertyOptional({ nullable: true, type: CurrencyAmountDto }) lineTotal: CurrencyAmountDto | null;
  @ApiProperty({ description: 'Whether the line can be bought: listed, priced and with a site to ship from' })
  isAvailable: boolean;
}

export class CartLinesResponseDto {
  @ApiProperty({ example: 'INR' }) currencyCode: string;
  @ApiPropertyOptional({ nullable: true }) selectedSiteId: string | null;
  @ApiProperty({ type: [CartLineResponseDto] }) items: CartLineResponseDto[];
  @ApiProperty({ type: CurrencyAmountDto }) subtotal: CurrencyAmountDto;
  @ApiProperty() itemCount: number;
}

export class CartLineTableResponseDto extends TableResponseDto<CartLineResponseDto> {
  @ApiProperty({ type: [CartLineResponseDto] })
  declare result: CartLineResponseDto[];

  @ApiProperty()
  declare count: number;

  @ApiProperty({ description: 'Current active filter/sort/visibility state' })
  declare state: TableState;

  @ApiPropertyOptional()
  declare activeViewId: string | null;
}
