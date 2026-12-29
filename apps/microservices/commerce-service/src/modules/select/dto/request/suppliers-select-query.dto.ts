import { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  Matches,
  ValidateNested,
} from 'class-validator';
import { CostCategoryValues } from '@/db/schema';

export const SupplierSelectModeValues = {
  PLAIN: 'plain',
  PRICED: 'priced',
  ITEM: 'item',
  ENROLLABLE: 'enrollable',
  BILLER: 'biller',
} as const;

// What every supplier picker can be narrowed by
class SupplierOptionsQueryDto extends SelectOptionsQueryDto {
  // Only suppliers that are one of our own sites
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  internalOnly?: boolean;
}

class SupplierSelectFiltersDto extends SupplierOptionsQueryDto {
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

  // The purchasing org whose terms (currencies, payment term) the options carry
  @IsOptional()
  @IsUUID('7')
  purchasingOrganizationId?: string;

  @IsOptional()
  @IsUUID('7')
  enrolledAtSiteId?: string;
}

export class PricedSuppliersSelectQueryDto extends SupplierSelectFiltersDto {
  @Equals(SupplierSelectModeValues.PRICED)
  mode: typeof SupplierSelectModeValues.PRICED;

  @IsUUID('7')
  enrolledAtSiteId: string;

  // The purchasing org the suppliers' prices are read in
  @IsUUID('7')
  purchasingOrganizationId: string;

  @IsUUID('7')
  pricedItemId: string;

  @IsUUID('7')
  pricedUomId: string;

  // How much is to be ordered, in pricedUomId: each price also says what one unit costs at this quantity
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  pricedQuantity?: number;

  // The day the prices are read on (YYYY-MM-DD, not after today at the site); today when left out
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'onDate must be YYYY-MM-DD' })
  onDate?: string;

  // The site and those of ours that may supply it: one that would invoice it is left out when its catalog does not sell
  // the item
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SiteTaxContextDto)
  siteTaxContexts: SiteTaxContextDto[];
}

// The suppliers that sell an inventory item: those with a supplier item for it, in any unit
export class ItemSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @Equals(SupplierSelectModeValues.ITEM)
  mode: typeof SupplierSelectModeValues.ITEM;

  @IsUUID('7')
  inventoryItemId: string;

  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  activeOnly?: boolean;
}

// The organization's active suppliers the request's workspace — a purchasing organization or a legal entity — has not
// enrolled yet
export class EnrollableSuppliersSelectQueryDto extends SupplierOptionsQueryDto {
  @Equals(SupplierSelectModeValues.ENROLLABLE)
  mode: typeof SupplierSelectModeValues.ENROLLABLE;
}

// The active suppliers who may bill the freight or the customs of an order besides its own supplier: those marked as a
// carrier or as a customs agent, enrolled anywhere or not
export class BillerSuppliersSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(SupplierSelectModeValues.BILLER)
  mode: typeof SupplierSelectModeValues.BILLER;

  @IsIn([CostCategoryValues.FREIGHT, CostCategoryValues.CUSTOMS])
  category: typeof CostCategoryValues.FREIGHT | typeof CostCategoryValues.CUSTOMS;
}

export const SUPPLIER_SELECT_MODES = {
  [SupplierSelectModeValues.PLAIN]: SuppliersSelectQueryDto,
  [SupplierSelectModeValues.PRICED]: PricedSuppliersSelectQueryDto,
  [SupplierSelectModeValues.ITEM]: ItemSuppliersSelectQueryDto,
  [SupplierSelectModeValues.ENROLLABLE]: EnrollableSuppliersSelectQueryDto,
  [SupplierSelectModeValues.BILLER]: BillerSuppliersSelectQueryDto,
} as const;
