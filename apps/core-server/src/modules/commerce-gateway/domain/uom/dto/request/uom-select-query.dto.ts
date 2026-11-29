import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform } from 'class-transformer';
import { Equals, IsBoolean, IsOptional, IsUUID } from 'class-validator';

export const UomSelectModeValues = {
  UNITS: 'units',
  ITEM_UNITS: 'itemUnits',
} as const;

export class UomSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [UomSelectModeValues.UNITS] })
  @Equals(UomSelectModeValues.UNITS)
  mode: typeof UomSelectModeValues.UNITS;

  @ApiPropertyOptional({ description: 'When true, only derived units (non-base) are returned' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  derivedOnly?: boolean;

  @ApiPropertyOptional({ description: 'When true, only base units are returned' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  baseOnly?: boolean;

  @ApiPropertyOptional({ description: 'Filter to UOMs sharing the given dimension' })
  @IsOptional()
  @IsUUID('7')
  dimensionId?: string;

  @ApiPropertyOptional({
    description:
      'Restrict to UOMs the given inventory item is allowed to transact in (primary UOM + per-item conversions + same-family UOMs).',
  })
  @IsOptional()
  @IsUUID('7')
  inventoryItemId?: string;

  @ApiPropertyOptional({
    description: 'With inventoryItemId, only the units this supplier has no supplier item for yet',
  })
  @IsOptional()
  @IsUUID('7')
  supplierId?: string;

  @ApiPropertyOptional({
    description: "With inventoryItemId, only the units this supplier sells the item in (its supplier items')",
  })
  @IsOptional()
  @IsUUID('7')
  soldBySupplierId?: string;
}

export class ItemUnitsUomSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [UomSelectModeValues.ITEM_UNITS] })
  @Equals(UomSelectModeValues.ITEM_UNITS)
  mode: typeof UomSelectModeValues.ITEM_UNITS;

  @ApiProperty({
    description:
      "The inventory item whose units are listed, each with its size against the item's primary unit (primaryUomQty per uomQty)",
  })
  @IsUUID('7')
  inventoryItemId: string;
}

export const UOM_SELECT_MODES = {
  [UomSelectModeValues.UNITS]: UomSelectQueryDto,
  [UomSelectModeValues.ITEM_UNITS]: ItemUnitsUomSelectQueryDto,
} as const;
