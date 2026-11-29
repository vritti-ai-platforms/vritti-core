import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsOptional, IsUUID } from 'class-validator';

export const InventoryItemMrpSelectModeValues = {
  ITEM: 'item',
  VARIANT: 'variant',
} as const;

class InventoryItemMrpsSelectFiltersDto extends SelectOptionsQueryDto {
  @ApiPropertyOptional({
    description: 'Only the MRPs printed in this currency, which is what a listing may be priced in',
  })
  @IsOptional()
  @IsCurrencyCode()
  currencyCode?: string;
}

export class InventoryItemMrpsSelectQueryDto extends InventoryItemMrpsSelectFiltersDto {
  @ApiProperty({ enum: [InventoryItemMrpSelectModeValues.ITEM] })
  @Equals(InventoryItemMrpSelectModeValues.ITEM)
  mode: typeof InventoryItemMrpSelectModeValues.ITEM;

  @ApiProperty({ description: 'Inventory item whose MRPs to list' })
  @IsUUID('7')
  inventoryItemId: string;

  @ApiPropertyOptional({ description: 'Unit the MRP is printed for' })
  @IsOptional()
  @IsUUID('7')
  uomId?: string;
}

export class VariantInventoryItemMrpsSelectQueryDto extends InventoryItemMrpsSelectFiltersDto {
  @ApiProperty({ enum: [InventoryItemMrpSelectModeValues.VARIANT] })
  @Equals(InventoryItemMrpSelectModeValues.VARIANT)
  mode: typeof InventoryItemMrpSelectModeValues.VARIANT;

  @ApiProperty({ description: 'Variant whose bill of materials decides which printed MRPs are offered' })
  @IsUUID('7')
  variantId: string;

  @ApiPropertyOptional({ description: 'Hide the MRPs this catalog already lists this variant at' })
  @IsOptional()
  @IsUUID('7')
  catalogId?: string;
}

export const INVENTORY_ITEM_MRP_SELECT_MODES = {
  [InventoryItemMrpSelectModeValues.ITEM]: InventoryItemMrpsSelectQueryDto,
  [InventoryItemMrpSelectModeValues.VARIANT]: VariantInventoryItemMrpsSelectQueryDto,
} as const;
