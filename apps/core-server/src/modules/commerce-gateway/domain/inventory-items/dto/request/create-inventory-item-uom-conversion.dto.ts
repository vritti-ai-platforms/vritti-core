import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, IsNumber, IsOptional, IsPositive, IsUUID, Max, Min } from 'class-validator';
import { MAX_UOM_QTY } from '../../../uom/dto/request/max-uom-qty';
import { UOM_SIZE_KINDS, type UomSizeKind } from '../../constants/uom-size-kinds';
import { ITEM_FIGURE_DECIMALS, MAX_ITEM_FIGURE } from './item-figure';

export class CreateInventoryItemUomConversionDto {
  @ApiProperty({ description: 'ID of the alternative UOM' })
  @IsUUID('7')
  uomId: string;

  @ApiProperty({
    description: 'Count of the item primary UOM in the ratio. Example for 1 Strip = 14 Each → primaryUomQty=14.',
    example: 14,
  })
  @IsInt()
  @Min(1)
  @Max(MAX_UOM_QTY)
  primaryUomQty: number;

  @ApiProperty({
    description: 'Count of the alternative UOM in the ratio. Example for 1 Strip = 14 Each → uomQty=1.',
    example: 1,
  })
  @IsInt()
  @Min(1)
  @Max(MAX_UOM_QTY)
  uomQty: number;

  @ApiPropertyOptional({
    description:
      'FIXED: the same size for every batch. PIECES_BY_BATCH: pieces that each weigh their own, measured per batch. CONTENT_BY_BATCH: what the goods hold, measured per batch and only priced by. FIXED when left out',
    enum: UOM_SIZE_KINDS,
    default: 'FIXED',
  })
  @IsOptional()
  @IsIn(UOM_SIZE_KINDS)
  sizeKind?: UomSizeKind;

  @ApiPropertyOptional({
    description: 'How far, in percent, a batch may be from the usual size; any size is taken when none is given',
    type: Number,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Up to 2 decimal places' })
  @Min(0)
  @Max(100)
  tolerancePercent?: number | null;

  @ApiPropertyOptional({
    description:
      "Weight of one pack of this unit, in the unit named beside it, greater than 0 with up to 6 decimals; null = the conversion factor × the primary unit's value",
    type: Number,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: ITEM_FIGURE_DECIMALS }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  weight?: number | null;

  @ApiPropertyOptional({
    description: 'The unit of weight the weight is in; grams when left out',
    type: String,
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  weightUomId?: string | null;

  @ApiPropertyOptional({
    description:
      "Volume of one pack of this unit, in the unit named beside it, greater than 0 with up to 6 decimals; null = the conversion factor × the primary unit's value",
    type: Number,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: ITEM_FIGURE_DECIMALS }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  volume?: number | null;

  @ApiPropertyOptional({
    description: 'The unit of volume the volume is in; millilitres when left out',
    type: String,
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  volumeUomId?: string | null;

  @ApiPropertyOptional({
    description:
      'Length of one pack of this unit, in the size unit, greater than 0 with up to 6 decimals; null = the pack is not fit-checked',
    type: Number,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: ITEM_FIGURE_DECIMALS }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  length?: number | null;

  @ApiPropertyOptional({
    description:
      'Width of one pack of this unit, in the size unit, greater than 0 with up to 6 decimals; null = the pack is not fit-checked',
    type: Number,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: ITEM_FIGURE_DECIMALS }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  width?: number | null;

  @ApiPropertyOptional({
    description:
      'Height of one pack of this unit, in the size unit, greater than 0 with up to 6 decimals; null = the pack is not fit-checked',
    type: Number,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: ITEM_FIGURE_DECIMALS }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  height?: number | null;

  @ApiPropertyOptional({
    description: 'The unit of length the length, width and height are in; millimetres when left out',
    type: String,
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  sizeUomId?: string | null;
}
