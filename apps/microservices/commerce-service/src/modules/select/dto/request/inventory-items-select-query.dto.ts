import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Transform } from 'class-transformer';
import { Equals, IsArray, IsIn, IsOptional, IsUUID } from 'class-validator';
import { type InventoryItemType, inventoryItemTypeEnum, StockStatusFilterValues } from '@/db/schema';

export const InventoryItemSelectModeValues = {
  PLAIN: 'plain',
  AT_SITE: 'atSite',
  FOR_SUPPLIER: 'forSupplier',
  QUOTATION: 'quotation',
} as const;

export class InventoryItemsSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(InventoryItemSelectModeValues.PLAIN)
  mode: typeof InventoryItemSelectModeValues.PLAIN;

  @IsOptional()
  @IsUUID('7')
  excludeOnSupplierId?: string;

  @IsOptional()
  @IsUUID('7')
  notAtSiteId?: string;

  // Only the items this site carries
  @IsOptional()
  @IsUUID('7')
  atSiteId?: string;

  // Leaves out the items a line of this order is made of already
  @IsOptional()
  @IsUUID('7')
  notOnOrderId?: string;

  // Only the items of one of these types
  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsIn(inventoryItemTypeEnum.enumValues, { each: true })
  types?: InventoryItemType[];

  // The site whose free stock of each item freeStock reads
  @IsOptional()
  @IsUUID('7')
  stockAtSiteId?: string;
}

class SiteInventoryItemsSelectFiltersDto extends SelectOptionsQueryDto {
  @IsUUID('7')
  atSiteId: string;

  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsIn(Object.values(StockStatusFilterValues), { each: true })
  stockStatus?: string[];

  @IsOptional()
  @Transform(({ value }) => (Array.isArray(value) ? value : String(value).split(',').filter(Boolean)))
  @IsArray()
  @IsUUID('7', { each: true })
  categoryIds?: string[];
}

export class AtSiteInventoryItemsSelectQueryDto extends SiteInventoryItemsSelectFiltersDto {
  @Equals(InventoryItemSelectModeValues.AT_SITE)
  mode: typeof InventoryItemSelectModeValues.AT_SITE;

  @IsOptional()
  @IsUUID('7')
  notOnPurchaseId?: string;
}

export class ForSupplierInventoryItemsSelectQueryDto extends SiteInventoryItemsSelectFiltersDto {
  @Equals(InventoryItemSelectModeValues.FOR_SUPPLIER)
  mode: typeof InventoryItemSelectModeValues.FOR_SUPPLIER;

  @IsUUID('7')
  supplierId: string;
}

export class QuotationInventoryItemsSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(InventoryItemSelectModeValues.QUOTATION)
  mode: typeof InventoryItemSelectModeValues.QUOTATION;

  @IsUUID('7')
  quotationId: string;
}

export const INVENTORY_ITEM_SELECT_MODES = {
  [InventoryItemSelectModeValues.PLAIN]: InventoryItemsSelectQueryDto,
  [InventoryItemSelectModeValues.AT_SITE]: AtSiteInventoryItemsSelectQueryDto,
  [InventoryItemSelectModeValues.FOR_SUPPLIER]: ForSupplierInventoryItemsSelectQueryDto,
  [InventoryItemSelectModeValues.QUOTATION]: QuotationInventoryItemsSelectQueryDto,
} as const;
