import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform, Type } from 'class-transformer';
import { Equals, IsArray, IsBoolean, IsNumber, IsOptional, IsPositive, IsUUID } from 'class-validator';

export const SiteSupplierSelectModeValues = {
  PLAIN: 'plain',
  PRICED: 'priced',
} as const;

class SiteSupplierSelectFiltersDto extends SelectOptionsQueryDto {
  // The purchasing org serving the site that the picker lists the suppliers of, with their terms and prices there
  @IsUUID('7')
  purchasingOrganizationId: string;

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

export class SiteSupplierSelectQueryDto extends SiteSupplierSelectFiltersDto {
  @Equals(SiteSupplierSelectModeValues.PLAIN)
  mode: typeof SiteSupplierSelectModeValues.PLAIN;

  // Only internal suppliers — other sites of ours, which supply by stock transfer
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  internalOnly?: boolean;
}

export class PricedSiteSupplierSelectQueryDto extends SiteSupplierSelectFiltersDto {
  @Equals(SiteSupplierSelectModeValues.PRICED)
  mode: typeof SiteSupplierSelectModeValues.PRICED;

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
}

export const SITE_SUPPLIER_SELECT_MODES = {
  [SiteSupplierSelectModeValues.PLAIN]: SiteSupplierSelectQueryDto,
  [SiteSupplierSelectModeValues.PRICED]: PricedSiteSupplierSelectQueryDto,
} as const;
