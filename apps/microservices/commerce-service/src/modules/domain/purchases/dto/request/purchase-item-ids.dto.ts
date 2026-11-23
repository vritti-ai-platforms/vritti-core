import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export const PURCHASE_ITEM_IDS_LIMIT = 500;

export class PurchaseItemIdsDto {
  @IsUUID('7')
  id: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(PURCHASE_ITEM_IDS_LIMIT)
  @ArrayUnique()
  @IsUUID('7', { each: true })
  itemIds: string[];
}
