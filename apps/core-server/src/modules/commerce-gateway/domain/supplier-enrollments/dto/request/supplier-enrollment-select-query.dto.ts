import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform } from 'class-transformer';
import { Equals, IsArray, IsBoolean, IsIn, IsOptional, IsUUID } from 'class-validator';
import {
  SUPPLIER_ENROLLMENT_STATUSES,
  type SupplierEnrollmentStatus,
} from '../response/supplier-enrollment-row-response.dto';

export const SupplierEnrollmentSelectModeValues = {
  PLAIN: 'plain',
  PRICED: 'priced',
} as const;

class SupplierEnrollmentSelectFiltersDto extends SelectOptionsQueryDto {
  @ApiPropertyOptional({
    description: "Only suppliers with this enrollment status at the session's site",
    enum: SUPPLIER_ENROLLMENT_STATUSES,
  })
  @IsOptional()
  @IsIn(SUPPLIER_ENROLLMENT_STATUSES)
  enrollmentStatus?: SupplierEnrollmentStatus;

  @ApiPropertyOptional({
    description: "Only suppliers active supplier-wide whose enrollment at the session's site, if any, is active",
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;

  @ApiPropertyOptional({
    type: [String],
    description:
      "Marks the suppliers the legal entity set up any of these inventory items for (comma-separated); onlySupplying or the site's rules keep only them",
  })
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsUUID('7', { each: true })
  supplyingInventoryItemIds?: string[];

  @ApiPropertyOptional({
    description:
      "With supplyingInventoryItemIds, only the suppliers that supply the item at the site (the site's rules may already)",
  })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  onlySupplying?: boolean;

  @ApiPropertyOptional({
    description:
      "Marks, and where the site's rules require it keeps, the suppliers set up for this purchase's items still to allocate",
  })
  @IsOptional()
  @IsUUID('7')
  forPurchaseId?: string;
}

export class SupplierEnrollmentSelectQueryDto extends SupplierEnrollmentSelectFiltersDto {
  @ApiProperty({ enum: [SupplierEnrollmentSelectModeValues.PLAIN] })
  @Equals(SupplierEnrollmentSelectModeValues.PLAIN)
  mode: typeof SupplierEnrollmentSelectModeValues.PLAIN;
}

export class PricedSupplierEnrollmentSelectQueryDto extends SupplierEnrollmentSelectFiltersDto {
  @ApiProperty({ enum: [SupplierEnrollmentSelectModeValues.PRICED] })
  @Equals(SupplierEnrollmentSelectModeValues.PRICED)
  mode: typeof SupplierEnrollmentSelectModeValues.PRICED;

  @ApiProperty({
    description:
      "The inventory item priced: itemPrice is each supplier's price today for it in pricedUomId at the session site (the site's own, else the legal entity's), null when it has none in that unit",
  })
  @IsUUID('7')
  pricedItemId: string;

  @ApiProperty({ description: 'The unit pricedItemId is priced in' })
  @IsUUID('7')
  pricedUomId: string;
}

export const SUPPLIER_ENROLLMENT_SELECT_MODES = {
  [SupplierEnrollmentSelectModeValues.PLAIN]: SupplierEnrollmentSelectQueryDto,
  [SupplierEnrollmentSelectModeValues.PRICED]: PricedSupplierEnrollmentSelectQueryDto,
} as const;
