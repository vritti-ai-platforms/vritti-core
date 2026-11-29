import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform } from 'class-transformer';
import { Equals, IsBoolean, IsOptional, IsUUID } from 'class-validator';

export const UomSelectModeValues = {
  UNITS: 'units',
  ITEM_UNITS: 'itemUnits',
} as const;

export class UomSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(UomSelectModeValues.UNITS)
  mode: typeof UomSelectModeValues.UNITS;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  derivedOnly?: boolean;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  baseOnly?: boolean;

  @IsOptional()
  @IsUUID('7')
  dimensionId?: string;

  @IsOptional()
  @IsUUID('7')
  inventoryItemId?: string;

  @IsOptional()
  @IsUUID('7')
  supplierId?: string;

  @IsOptional()
  @IsUUID('7')
  soldBySupplierId?: string;
}

export class ItemUnitsUomSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(UomSelectModeValues.ITEM_UNITS)
  mode: typeof UomSelectModeValues.ITEM_UNITS;

  @IsUUID('7')
  inventoryItemId: string;
}

export const UOM_SELECT_MODES = {
  [UomSelectModeValues.UNITS]: UomSelectQueryDto,
  [UomSelectModeValues.ITEM_UNITS]: ItemUnitsUomSelectQueryDto,
} as const;
