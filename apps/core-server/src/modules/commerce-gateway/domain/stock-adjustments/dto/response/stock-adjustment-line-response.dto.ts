import { DisplayUomQuantityResponseDto } from '@commerce/uom/dto/response/display-uom-quantity-response.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class StockAdjustmentLineDisplayResponseDto {
  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  primaryUomQty: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  quantTotalQuantity: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  quantReservedQuantity: DisplayUomQuantityResponseDto | null;

  @ApiProperty({ type: DisplayUomQuantityResponseDto, nullable: true })
  quantAvailableQuantity: DisplayUomQuantityResponseDto | null;
}

export class StockAdjustmentLineResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() stockAdjustmentId: string;

  // Register intent (OPENING_STOCK):
  @ApiPropertyOptional({ nullable: true }) stockAdjustmentLotId: string | null;
  @ApiPropertyOptional({ nullable: true }) locationId: string | null;
  @ApiPropertyOptional({ nullable: true }) locationName: string | null;

  // Lot info denormalized from stock_adjustment_lots (for display)
  @ApiPropertyOptional({ nullable: true }) lotNumber: string | null;
  @ApiPropertyOptional({ nullable: true }) manufacturingDate: string | null;
  @ApiPropertyOptional({ nullable: true }) expiryDate: string | null;

  // Change intent (deduct/CORRECTION):
  @ApiPropertyOptional({ nullable: true }) quantId: string | null;
  @ApiPropertyOptional({ nullable: true }) quantLotNumber: string | null;
  @ApiPropertyOptional({ nullable: true }) quantLocationId: string | null;
  @ApiPropertyOptional({ nullable: true }) quantLocationName: string | null;
  @ApiPropertyOptional({ nullable: true }) quantTotalQuantity: number | null;
  @ApiPropertyOptional({ nullable: true }) quantReservedQuantity: number | null;
  @ApiPropertyOptional({ nullable: true }) quantAvailableQuantity: number | null;

  @ApiProperty() uomId: string;
  @ApiProperty() uomName: string;
  @ApiProperty() uomSymbol: string;

  @ApiProperty({ description: 'Line quantity in the line UOM' }) uomQty: number;
  @ApiProperty({ description: 'Snapshot of line quantity converted to the item primary UOM at create/update time' })
  primaryUomQty: number;

  @ApiPropertyOptional({
    description: 'Its pieces, for an item counted in pieces of its own weight',
    type: Number,
    nullable: true,
  })
  packQty: number | null;

  @ApiPropertyOptional({ description: 'Pieces the source stock holds', type: Number, nullable: true })
  quantPackQty: number | null;
  @ApiPropertyOptional({ nullable: true, description: 'Set after publish' })
  resolvedQuantId: string | null;
  @ApiProperty() isBalanced: boolean;
  @ApiProperty() lineItemsCount: number;
  @ApiProperty() metadata: Record<string, unknown>;
  @ApiProperty() createdAt: string;

  @ApiProperty({
    type: StockAdjustmentLineDisplayResponseDto,
    description: "These quantities in the item's display unit",
  })
  display: StockAdjustmentLineDisplayResponseDto;
}
