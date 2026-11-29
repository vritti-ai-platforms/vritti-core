import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform } from 'class-transformer';
import { Equals, IsArray, IsBoolean, IsOptional, IsUUID } from 'class-validator';

export const SupplierSelectModeValues = {
  PLAIN: 'plain',
  PRICED: 'priced',
} as const;

class SupplierSelectFiltersDto extends SelectOptionsQueryDto {
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;

  @IsOptional()
  @IsUUID('7')
  inventoryItemId?: string;

  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsUUID('7', { each: true })
  supplyingInventoryItemIds?: string[];

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  onlySupplying?: boolean;

  @IsOptional()
  @IsUUID('7')
  forPurchaseId?: string;
}

export class SuppliersSelectQueryDto extends SupplierSelectFiltersDto {
  @Equals(SupplierSelectModeValues.PLAIN)
  mode: typeof SupplierSelectModeValues.PLAIN;

  @IsOptional()
  @IsUUID('7')
  enrolledAtSiteId?: string;
}

export class PricedSuppliersSelectQueryDto extends SupplierSelectFiltersDto {
  @Equals(SupplierSelectModeValues.PRICED)
  mode: typeof SupplierSelectModeValues.PRICED;

  @IsUUID('7')
  enrolledAtSiteId: string;

  @IsUUID('7')
  pricedItemId: string;

  @IsUUID('7')
  pricedUomId: string;
}

export const SUPPLIER_SELECT_MODES = {
  [SupplierSelectModeValues.PLAIN]: SuppliersSelectQueryDto,
  [SupplierSelectModeValues.PRICED]: PricedSuppliersSelectQueryDto,
} as const;
