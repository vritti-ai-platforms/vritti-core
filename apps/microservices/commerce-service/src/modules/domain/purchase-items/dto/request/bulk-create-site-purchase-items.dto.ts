import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsUUID, ValidateNested } from 'class-validator';
import { BULK_ADD_LIMIT, BulkPurchaseItemDto } from './bulk-create-purchase-items.dto';

export class BulkCreateSitePurchaseItemsDto {
  // The site's purchase
  @IsUUID('7')
  id: string;

  // Each picked item with its quantity in the item's primary unit
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_ADD_LIMIT)
  @ValidateNested({ each: true })
  @Type(() => BulkPurchaseItemDto)
  items: BulkPurchaseItemDto[];
}
