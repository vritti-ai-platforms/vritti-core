import { IsEnum, IsInt, IsNumber, IsOptional, IsPositive, IsUUID, Max, Min } from 'class-validator';
import { MAX_ITEM_FIGURE, MAX_UOM_QTY, type UomSizeKind, UomSizeKindValues } from '@/db/schema';

export class CreateInventoryItemUomConversionDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsUUID('7')
  uomId: string;

  @IsInt()
  @Min(1)
  @Max(MAX_UOM_QTY)
  primaryUomQty: number;

  @IsInt()
  @Min(1)
  @Max(MAX_UOM_QTY)
  uomQty: number;

  // FIXED when none is named: the same size for every batch
  @IsOptional()
  @IsEnum(UomSizeKindValues)
  sizeKind?: UomSizeKind;

  // How far, in percent, a batch may be from the usual size; any size is taken when none is given
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Up to 2 decimal places' })
  @Min(0)
  @Max(100)
  tolerancePercent?: number | null;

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
