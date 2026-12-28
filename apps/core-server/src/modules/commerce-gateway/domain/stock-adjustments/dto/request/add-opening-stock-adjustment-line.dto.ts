import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsUUID } from 'class-validator';

export class AddOpeningStockAdjustmentLineDto {
  @ApiProperty({ description: 'Storage location ID (required for OPENING_STOCK lines)' })
  @IsUUID('7')
  locationId: string;

  @ApiPropertyOptional({ description: 'Stock adjustment lot draft ID (required for lot/lot_serial-tracked items)' })
  @IsOptional()
  @IsUUID('7')
  stockAdjustmentLotId?: string | null;

  @ApiPropertyOptional({
    description:
      'Line quantity in the line UOM (magnitude — sign comes from adjustment.type); worked out from the pieces when only they are given',
    type: Number,
  })
  @IsOptional()
  @IsNumber()
  uomQty?: number;

  @ApiPropertyOptional({
    description: 'How many whole pieces, for an item counted in pieces of its own weight and entered in another unit',
    type: Number,
  })
  @IsOptional()
  @IsInt()
  pieces?: number;

  @ApiProperty({ description: 'UOM the line quantity is expressed in. Must be in the item allowed-UOM set.' })
  @IsUUID('7')
  uomId: string;
}
