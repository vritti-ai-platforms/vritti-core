import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Max, MaxLength } from 'class-validator';
import {
  type InventoryItemType,
  type InventoryPickStrategy,
  InventoryPickStrategyValues,
  MAX_ITEM_FIGURE,
} from '@/db/schema';

export class UpdateInventoryItemDto {
  @IsUUID('7')
  id: string;

  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @IsCode()
  sku?: string;

  @IsOptional()
  @IsEnum(['RAW_MATERIAL', 'SEMI_FINISHED', 'FINISHED_GOOD', 'PACKAGING', 'CONSUMABLE'])
  type?: InventoryItemType;

  @IsOptional()
  @IsUUID('7')
  categoryId?: string;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @IsOptional()
  @IsUUID('7')
  displayUomId?: string;

  @IsOptional()
  @IsBoolean()
  cascadeUnits?: boolean;

  @IsEnum(InventoryPickStrategyValues)
  @IsOptional()
  pickStrategy?: InventoryPickStrategy;

  @Trim()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  commodityCode?: string | null;

  @IsOptional()
  @IsUUID('7')
  taxClassId?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  weight?: number | null;

  // The unit the weight is entered in; grams when none is named
  @IsOptional()
  @IsUUID('7')
  weightUomId?: string | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  netWeight?: number | null;

  // The unit the net weight is entered in; grams when none is named
  @IsOptional()
  @IsUUID('7')
  netWeightUomId?: string | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  volume?: number | null;

  // The unit the volume is entered in; millilitres when none is named
  @IsOptional()
  @IsUUID('7')
  volumeUomId?: string | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  length?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  width?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 6 }, { message: 'Up to 6 decimal places' })
  @IsPositive()
  @Max(MAX_ITEM_FIGURE)
  height?: number | null;

  // The unit the length, width and height are entered in; millimetres when none is named
  @IsOptional()
  @IsUUID('7')
  sizeUomId?: string | null;
}
