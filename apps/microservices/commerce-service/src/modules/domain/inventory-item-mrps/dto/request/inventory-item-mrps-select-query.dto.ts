import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsOptional, IsUUID } from 'class-validator';

export const InventoryItemMrpSelectModeValues = {
  ITEM: 'item',
  VARIANT: 'variant',
  QUOTATION: 'quotation',
} as const;

class InventoryItemMrpsSelectFiltersDto extends SelectOptionsQueryDto {
  @IsOptional()
  @IsCurrencyCode()
  currencyCode?: string;
}

export class InventoryItemMrpsSelectQueryDto extends InventoryItemMrpsSelectFiltersDto {
  @Equals(InventoryItemMrpSelectModeValues.ITEM)
  mode: typeof InventoryItemMrpSelectModeValues.ITEM;

  @IsUUID('7')
  inventoryItemId: string;

  @IsOptional()
  @IsUUID('7')
  uomId?: string;
}

export class QuotationInventoryItemMrpsSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(InventoryItemMrpSelectModeValues.QUOTATION)
  mode: typeof InventoryItemMrpSelectModeValues.QUOTATION;

  @IsUUID('7')
  quotationId: string;

  @IsUUID('7')
  inventoryItemId: string;

  @IsUUID('7')
  uomId: string;
}

export class VariantInventoryItemMrpsSelectQueryDto extends InventoryItemMrpsSelectFiltersDto {
  @Equals(InventoryItemMrpSelectModeValues.VARIANT)
  mode: typeof InventoryItemMrpSelectModeValues.VARIANT;

  @IsUUID('7')
  variantId: string;

  @IsOptional()
  @IsUUID('7')
  catalogId?: string;
}

export const INVENTORY_ITEM_MRP_SELECT_MODES = {
  [InventoryItemMrpSelectModeValues.ITEM]: InventoryItemMrpsSelectQueryDto,
  [InventoryItemMrpSelectModeValues.VARIANT]: VariantInventoryItemMrpsSelectQueryDto,
  [InventoryItemMrpSelectModeValues.QUOTATION]: QuotationInventoryItemMrpsSelectQueryDto,
} as const;
