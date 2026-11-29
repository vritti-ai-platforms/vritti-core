import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform } from 'class-transformer';
import { Equals, IsArray, IsBoolean, IsIn, IsOptional, IsUUID } from 'class-validator';
import { type SupplierEnrollmentStatus, SupplierEnrollmentStatusValues } from '../entity/supplier-enrollment-row.dto';

export const SupplierEnrollmentSelectModeValues = {
  PLAIN: 'plain',
  PRICED: 'priced',
} as const;

class SupplierEnrollmentSelectFiltersDto extends SelectOptionsQueryDto {
  @IsOptional()
  @IsIn(Object.values(SupplierEnrollmentStatusValues))
  enrollmentStatus?: SupplierEnrollmentStatus;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;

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

export class SupplierEnrollmentSelectQueryDto extends SupplierEnrollmentSelectFiltersDto {
  @Equals(SupplierEnrollmentSelectModeValues.PLAIN)
  mode: typeof SupplierEnrollmentSelectModeValues.PLAIN;
}

export class PricedSupplierEnrollmentSelectQueryDto extends SupplierEnrollmentSelectFiltersDto {
  @Equals(SupplierEnrollmentSelectModeValues.PRICED)
  mode: typeof SupplierEnrollmentSelectModeValues.PRICED;

  @IsUUID('7')
  pricedItemId: string;

  @IsUUID('7')
  pricedUomId: string;
}

export const SUPPLIER_ENROLLMENT_SELECT_MODES = {
  [SupplierEnrollmentSelectModeValues.PLAIN]: SupplierEnrollmentSelectQueryDto,
  [SupplierEnrollmentSelectModeValues.PRICED]: PricedSupplierEnrollmentSelectQueryDto,
} as const;
