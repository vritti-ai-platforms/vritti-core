import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Max, MaxLength } from 'class-validator';
import { ITEM_FIGURE_DECIMALS, MAX_ITEM_FIGURE } from './item-figure';

export class UpdateInventoryItemDto {
  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Item name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Item SKU' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsCode()
  sku?: string;

  @ApiPropertyOptional({
    description: 'Item type',
    enum: ['RAW_MATERIAL', 'SEMI_FINISHED', 'FINISHED_GOOD', 'PACKAGING', 'CONSUMABLE'],
  })
  @IsOptional()
  @IsEnum(['RAW_MATERIAL', 'SEMI_FINISHED', 'FINISHED_GOOD', 'PACKAGING', 'CONSUMABLE'])
  type?: string;

  @ApiPropertyOptional({ description: 'Category ID' })
  @IsOptional()
  @IsUUID('7')
  categoryId?: string;

  @Trim()
  @ApiPropertyOptional({ description: 'Description' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({ description: 'Unit of measure ID' })
  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @ApiPropertyOptional({ description: 'Unit the item is displayed in — its primary unit or one it converts to' })
  @IsOptional()
  @IsUUID('7')
  displayUomId?: string;

  @ApiPropertyOptional({
    description:
      'Break quantities down through every pack between the display and primary unit (9 box + 5 strip + 2 tab)',
  })
  @IsOptional()
  @IsBoolean()
  cascadeUnits?: boolean;

  @ApiPropertyOptional({
    description: 'Pick strategy for lot/serial tracked items',
    enum: ['NONE', 'FIFO', 'FEFO'],
    default: 'NONE',
  })
  @IsOptional()
  @IsEnum(['NONE', 'FIFO', 'FEFO'])
  pickStrategy?: 'NONE' | 'FIFO' | 'FEFO';

  @Trim()
  @ApiPropertyOptional({
    description: 'Commodity code (HS or a national tariff code) for tax reporting',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  commodityCode?: string | null;

  @ApiPropertyOptional({ description: 'Tax class the goods are bought under' })
  @IsOptional()
  @IsUUID('7')
  taxClassId?: string;

  @ApiPropertyOptional({
    description:
      'Weight of one primary unit, in the unit named beside it, greater than 0 with up to 6 decimals; null clears it',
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
      'Weight of the contents of one primary unit without its packaging, in the unit named beside it, greater than 0 with up to 6 decimals and not above the weight; null clears it',
    type: Number,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: ITEM_FIGURE_DECIMALS }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  netWeight?: number | null;

  @ApiPropertyOptional({
    description: 'The unit of weight the net weight is in; grams when left out',
    type: String,
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  netWeightUomId?: string | null;

  @ApiPropertyOptional({
    description:
      'Volume of one primary unit, in the unit named beside it, greater than 0 with up to 6 decimals; null clears it',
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
    description: 'Length of one primary unit, in the size unit, greater than 0 with up to 6 decimals; null clears it',
    type: Number,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: ITEM_FIGURE_DECIMALS }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  length?: number | null;

  @ApiPropertyOptional({
    description: 'Width of one primary unit, in the size unit, greater than 0 with up to 6 decimals; null clears it',
    type: Number,
    nullable: true,
  })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: ITEM_FIGURE_DECIMALS }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  width?: number | null;

  @ApiPropertyOptional({
    description: 'Height of one primary unit, in the size unit, greater than 0 with up to 6 decimals; null clears it',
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
