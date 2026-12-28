import { DisplayUomQuantityResponseDto } from '@commerce/uom/dto/response/display-uom-quantity-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

// One row of a location's stocked items (grouped across quants, non-zero).
export class LocationItemDisplayResponseDto {
  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  totalQuantity: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  availableQuantity: DisplayUomQuantityResponseDto | null;
}

export class LocationItemResponseDto {
  @ApiProperty() inventoryItemId: string;
  @ApiProperty() itemName: string;
  @ApiProperty() itemSku: string;
  @ApiProperty() uomSymbol: string;
  @ApiProperty() totalQuantity: number;
  @ApiProperty() availableQuantity: number;

  @ApiPropertyOptional({
    description: 'Pieces held, for an item counted in pieces of its own weight',
    type: Number,
    nullable: true,
  })
  packQty: number | null;

  @ApiPropertyOptional({ description: 'Pieces still free', type: Number, nullable: true })
  availablePackQty: number | null;

  @ApiPropertyOptional({ description: 'Symbol of the unit the pieces are counted in', type: String, nullable: true })
  packUomSymbol: string | null;
  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true }) totalValue: CurrencyAmountDto | null;
  @ApiProperty() batchCount: number;

  @ApiProperty({ type: LocationItemDisplayResponseDto, description: "These quantities in the item's display unit" })
  display: LocationItemDisplayResponseDto;
}
