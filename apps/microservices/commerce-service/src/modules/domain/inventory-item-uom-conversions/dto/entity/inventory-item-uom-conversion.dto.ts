import _ from '@vritti/api-sdk/lodash';
import type { InventoryItemUomConversion, ItemFigureEntries, UomSizeKind } from '@/db/schema';

type ConversionRow = InventoryItemUomConversion & {
  uomName: string;
  uomSymbol: string;
};

export class InventoryItemUomConversionDto {
  id: string;
  inventoryItemId: string;
  uomId: string;
  uomName: string;
  uomSymbol: string;
  primaryUomQty: number;
  uomQty: number;
  sizeKind: UomSizeKind;
  tolerancePercent: number | null;
  // Derived: 1 UOM unit = `toPrimaryConversionFactor` primary units.
  toPrimaryConversionFactor: number;
  // Derived: 1 primary unit = `toUomConversionFactor` UOM units.
  toUomConversionFactor: number;
  // In grams, millilitres and millimetres; `figures` has them as they were entered
  weight: number | null;
  volume: number | null;
  length: number | null;
  width: number | null;
  height: number | null;
  figures: Omit<ItemFigureEntries, 'netWeight'>;
  isDisplayUnit: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;

  static from(
    row: ConversionRow,
    figures: ItemFigureEntries,
    isUsedBySupplierItem = false,
    isDisplayUnit = false,
  ): InventoryItemUomConversionDto {
    const dto = new InventoryItemUomConversionDto();
    dto.id = row.id;
    dto.inventoryItemId = row.inventoryItemId;
    dto.uomId = row.uomId;
    dto.uomName = row.uomName;
    dto.uomSymbol = row.uomSymbol;
    dto.primaryUomQty = row.primaryUomQty;
    dto.uomQty = row.uomQty;
    dto.sizeKind = row.sizeKind;
    dto.tolerancePercent = row.tolerancePercent;
    dto.toPrimaryConversionFactor = row.primaryUomQty / row.uomQty;
    dto.toUomConversionFactor = row.uomQty / row.primaryUomQty;
    dto.weight = row.weight ?? null;
    dto.volume = row.volume ?? null;
    dto.length = row.length ?? null;
    dto.width = row.width ?? null;
    dto.height = row.height ?? null;
    dto.figures = _.omit(figures, 'netWeight');
    dto.isDisplayUnit = isDisplayUnit;
    dto.canDelete = !isUsedBySupplierItem && !isDisplayUnit;
    dto.createdAt = row.createdAt.toISOString();
    dto.updatedAt = row.updatedAt.toISOString();
    return dto;
  }
}
