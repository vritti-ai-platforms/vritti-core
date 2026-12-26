import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsIn, IsOptional, IsUUID } from 'class-validator';
import { UOM_MEASURES } from './create-uom-dimension.dto';

export const UomSelectModeValues = {
  UNITS: 'units',
  ITEM_UNITS: 'itemUnits',
  SUPPLIER_UNITS: 'supplierUnits',
  NEW_SUPPLIER_UNITS: 'newSupplierUnits',
  QUOTATION: 'quotation',
} as const;

export const UomKindValues = {
  BASE: 'base',
  DERIVED: 'derived',
} as const;

export type UomKind = (typeof UomKindValues)[keyof typeof UomKindValues];

export class UomSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ enum: [UomSelectModeValues.UNITS] })
  @Equals(UomSelectModeValues.UNITS)
  mode: typeof UomSelectModeValues.UNITS;

  @ApiPropertyOptional({ description: "Only this dimension's units" })
  @IsOptional()
  @IsUUID('7')
  dimensionId?: string;

  @ApiPropertyOptional({ description: 'Only base units or only derived units', enum: Object.values(UomKindValues) })
  @IsOptional()
  @IsIn(Object.values(UomKindValues))
  kind?: UomKind;

  @ApiPropertyOptional({
    description: 'Only the units of the dimension that holds the organization’s weights, or its volumes',
    enum: UOM_MEASURES,
  })
  @IsOptional()
  @IsIn(UOM_MEASURES)
  measure?: (typeof UOM_MEASURES)[number];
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
