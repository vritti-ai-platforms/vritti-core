import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsIn, IsOptional, IsUUID } from 'class-validator';
import { type StandardMeasure, StandardMeasureValues } from '@/db/schema';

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
  // A packing unit that is not itself a number of another one
  PACKING: 'packing',
} as const;

export type UomKind = (typeof UomKindValues)[keyof typeof UomKindValues];

export class UomSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(UomSelectModeValues.UNITS)
  mode: typeof UomSelectModeValues.UNITS;

  @IsOptional()
  @IsUUID('7')
  measureId?: string;

  @IsOptional()
  @IsIn(Object.values(UomKindValues))
  kind?: UomKind;

  // Only the units of a standard measure, such as the weights
  @IsOptional()
  @IsIn(Object.values(StandardMeasureValues))
  measure?: StandardMeasure;
}

export class ItemUnitsUomSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(UomSelectModeValues.ITEM_UNITS)
  mode: typeof UomSelectModeValues.ITEM_UNITS;

  @IsUUID('7')
  inventoryItemId: string;
}

export class SupplierUnitsUomSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(UomSelectModeValues.SUPPLIER_UNITS)
  mode: typeof UomSelectModeValues.SUPPLIER_UNITS;

  @IsUUID('7')
  inventoryItemId: string;

  @IsUUID('7')
  supplierId: string;
}

export class NewSupplierUnitsUomSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(UomSelectModeValues.NEW_SUPPLIER_UNITS)
  mode: typeof UomSelectModeValues.NEW_SUPPLIER_UNITS;

  @IsUUID('7')
  inventoryItemId: string;

  @IsUUID('7')
  supplierId: string;

  // The supplier item being edited, whose own unit stays listed
  @IsOptional()
  @IsUUID('7')
  supplierItemId?: string;
}

export class QuotationUomSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(UomSelectModeValues.QUOTATION)
  mode: typeof UomSelectModeValues.QUOTATION;

  @IsUUID('7')
  quotationId: string;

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
