import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { UOM_SIZE_KINDS, type UomSizeKind } from '../../constants/uom-size-kinds';

export class InventoryItemUnitResponseDto {
  @ApiProperty({ description: 'UOM ID' })
  uomId: string;

  @ApiProperty({ example: 'Strip' })
  name: string;

  @ApiProperty({ example: 'strip' })
  symbol: string;

  @ApiProperty({ description: 'Primary units in `uomQty` of this unit', example: 10 })
  primaryUomQty: number;

  @ApiProperty({ description: 'Units of this UOM matching `primaryUomQty` primary units', example: 1 })
  uomQty: number;

  @ApiProperty({
    description: "Whether the unit is one of the item's own pack conversions rather than a unit of its family",
  })
  isPack: boolean;

  @ApiProperty({ description: 'How many decimals a quantity in the unit may have', example: 0 })
  decimals: number;
}

export class UnitByBatchResponseDto {
  @ApiProperty({ description: 'UOM ID' })
  uomId: string;

  @ApiProperty({ example: 'wheel' })
  symbol: string;

  @ApiProperty({ description: 'How many decimals a quantity in the unit may have', example: 0 })
  decimals: number;

  @ApiProperty({ description: 'How many of this unit usually come to `primaryUomQty` stock units', example: 10 })
  uomQty: number;

  @ApiProperty({ description: 'Stock units they usually come to', example: 103 })
  primaryUomQty: number;

  @ApiProperty({
    enum: UOM_SIZE_KINDS,
    description: 'PIECES_BY_BATCH for pieces of their own weight, CONTENT_BY_BATCH for what the goods hold',
  })
  sizeKind: UomSizeKind;

  @ApiProperty({
    description: 'How far, in percent, a batch may be from the usual size; null = any size',
    type: Number,
    nullable: true,
  })
  tolerancePercent: number | null;
}

export class InventoryItemUnitsResponseDto {
  @ApiProperty({ description: "The item's primary unit — quantities are stored in it" })
  primaryUomId: string;

  @ApiProperty({ description: 'How many decimals a quantity in the stock unit may have' })
  primaryUomDecimals: number;

  @ApiProperty({ description: 'The unit the item is displayed in, selected by default when entering a quantity' })
  displayUomId: string;

  @ApiProperty({ description: 'Whether quantities break down through every pack between the display and primary unit' })
  cascadeUnits: boolean;

  @ApiProperty({ type: [InventoryItemUnitResponseDto] })
  units: InventoryItemUnitResponseDto[];

  @ApiPropertyOptional({
    type: () => UnitByBatchResponseDto,
    description: 'The unit whose size is measured batch by batch; null when every size is fixed',
    nullable: true,
  })
  unitByBatch: UnitByBatchResponseDto | null;
}
