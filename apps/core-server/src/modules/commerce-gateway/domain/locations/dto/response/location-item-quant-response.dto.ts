import { DisplayUomQuantityResponseDto } from '@commerce/uom/dto/response/display-uom-quantity-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

// Per-quant breakdown row for a single item within a location (cost batch level).
export class LocationItemQuantDisplayResponseDto {
  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  quantity: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  availableQuantity: DisplayUomQuantityResponseDto | null;
}

export class LocationItemQuantResponseDto {
  @ApiProperty() quantId: string;
  @ApiPropertyOptional({ nullable: true }) lotNumber: string | null;
  @ApiPropertyOptional({ nullable: true }) expiryDate: string | null;
  @ApiProperty() quantity: number;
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
  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true }) unitCost: CurrencyAmountDto | null;
  @ApiPropertyOptional({ type: CurrencyAmountDto, nullable: true }) quantValue: CurrencyAmountDto | null;

  @ApiProperty({
    type: LocationItemQuantDisplayResponseDto,
    description: "These quantities in the item's display unit",
  })
  display: LocationItemQuantDisplayResponseDto;
}
