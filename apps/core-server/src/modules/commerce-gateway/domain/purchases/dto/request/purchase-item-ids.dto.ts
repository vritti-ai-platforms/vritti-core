import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export const PURCHASE_ITEM_IDS_LIMIT = 500;

export class PurchaseItemIdsDto {
  @ApiProperty({
    type: [String],
    description: "The purchase's items to act on, each once",
    maxItems: PURCHASE_ITEM_IDS_LIMIT,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(PURCHASE_ITEM_IDS_LIMIT)
  @ArrayUnique()
  @IsUUID('7', { each: true })
  itemIds: string[];
}
