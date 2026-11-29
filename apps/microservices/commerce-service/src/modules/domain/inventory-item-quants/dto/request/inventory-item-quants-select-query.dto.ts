import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { Equals, IsUUID } from 'class-validator';

export const QuantSelectModeValues = {
  ITEM: 'item',
  ALL: 'all',
} as const;

export class InventoryItemQuantsSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(QuantSelectModeValues.ITEM)
  mode: typeof QuantSelectModeValues.ITEM;

  @IsUUID('7')
  inventoryItemId: string;
}

export class AllInventoryItemQuantsSelectQueryDto extends SelectOptionsQueryDto {
  @Equals(QuantSelectModeValues.ALL)
  mode: typeof QuantSelectModeValues.ALL;
}

export const QUANT_SELECT_MODES = {
  [QuantSelectModeValues.ITEM]: InventoryItemQuantsSelectQueryDto,
  [QuantSelectModeValues.ALL]: AllInventoryItemQuantsSelectQueryDto,
} as const;
