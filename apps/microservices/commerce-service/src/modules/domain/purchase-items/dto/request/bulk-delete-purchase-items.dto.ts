import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';
import { BULK_ADD_LIMIT } from './bulk-create-purchase-items.dto';

export class BulkDeletePurchaseItemsDto {
  // The purchase
  @IsUUID('7')
  id: string;

  // The purchase items to remove
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_ADD_LIMIT)
  @IsUUID('7', { each: true })
  itemIds: string[];
}
