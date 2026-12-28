import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsIn, IsOptional, IsUUID } from 'class-validator';

export const UomSelectModeValues = {
  UNITS: 'units',
  ITEM_UNITS: 'itemUnits',
  SUPPLIER_UNITS: 'supplierUnits',
  NEW_SUPPLIER_UNITS: 'newSupplierUnits',
  QUOTATION: 'quotation',
} as const;

// The measures of the standard list pickers narrow units to
export const StandardMeasureValues = {
  WEIGHT: 'WEIGHT',
  VOLUME: 'VOLUME',
  LENGTH: 'LENGTH',
} as const;

export type StandardMeasure = (typeof StandardMeasureValues)[keyof typeof StandardMeasureValues];

export const UomKindValues = {
  BASE: 'base',
  DERIVED: 'derived',
  // A packing unit that is not itself a number of another one
  PACKING: 'packing',
} as const;

export type UomKind = (typeof UomKindValues)[keyof typeof UomKindValues];

export class UomSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [UomSelectModeValues.UNITS] })
  @Equals(UomSelectModeValues.UNITS)
  mode: typeof UomSelectModeValues.UNITS;

  @ApiPropertyOptional({ description: "Only this measure's units" })
  @IsOptional()
  @IsUUID('7')
  measureId?: string;

  @ApiPropertyOptional({
    description: 'Only base units, only derived units, or only packing units that are not a number of another one',
    enum: Object.values(UomKindValues),
  })
  @IsOptional()
  @IsIn(Object.values(UomKindValues))
  kind?: UomKind;

  @ApiPropertyOptional({
    description: 'Only the units of weight, volume or length',
    enum: Object.values(StandardMeasureValues),
  })
  @IsOptional()
  @IsIn(Object.values(StandardMeasureValues))
  measure?: StandardMeasure;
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

export class SupplierUnitsUomSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [UomSelectModeValues.SUPPLIER_UNITS] })
  @Equals(UomSelectModeValues.SUPPLIER_UNITS)
  mode: typeof UomSelectModeValues.SUPPLIER_UNITS;

  @ApiProperty({ description: 'The item whose units are listed' })
  @IsUUID('7')
  inventoryItemId: string;

  @ApiProperty({ description: "The supplier: lists the units it sells the item in (its supplier items')" })
  @IsUUID('7')
  supplierId: string;
}

export class NewSupplierUnitsUomSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [UomSelectModeValues.NEW_SUPPLIER_UNITS] })
  @Equals(UomSelectModeValues.NEW_SUPPLIER_UNITS)
  mode: typeof UomSelectModeValues.NEW_SUPPLIER_UNITS;

  @ApiProperty({ description: 'The item whose units are listed' })
  @IsUUID('7')
  inventoryItemId: string;

  @ApiProperty({ description: 'The supplier: lists the units it has no supplier item for the item in yet' })
  @IsUUID('7')
  supplierId: string;

  @ApiPropertyOptional({ description: 'The supplier item being edited, whose own unit stays listed' })
  @IsOptional()
  @IsUUID('7')
  supplierItemId?: string;
}

export class QuotationUomSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [UomSelectModeValues.QUOTATION] })
  @Equals(UomSelectModeValues.QUOTATION)
  mode: typeof UomSelectModeValues.QUOTATION;

  @ApiProperty({
    description:
      "The quotation lines are added to: lists the item's units it can take another line for — all while its purchasing organization may quote new MRPs, else those it doesn't yet quote the item in with no MRP and every MRP it has there",
  })
  @IsUUID('7')
  quotationId: string;

  @ApiProperty({ description: 'The item whose units are listed' })
  @IsUUID('7')
  inventoryItemId: string;
}

export const UOM_SELECT_MODES = {
  [UomSelectModeValues.UNITS]: UomSelectQueryDto,
  [UomSelectModeValues.ITEM_UNITS]: ItemUnitsUomSelectQueryDto,
  [UomSelectModeValues.SUPPLIER_UNITS]: SupplierUnitsUomSelectQueryDto,
  [UomSelectModeValues.NEW_SUPPLIER_UNITS]: NewSupplierUnitsUomSelectQueryDto,
  [UomSelectModeValues.QUOTATION]: QuotationUomSelectQueryDto,
} as const;
