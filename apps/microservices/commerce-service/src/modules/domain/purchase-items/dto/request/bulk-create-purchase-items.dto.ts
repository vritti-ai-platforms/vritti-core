import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsNumber, IsPositive, IsUUID, ValidateNested } from 'class-validator';

// The most items one bulk add takes
export const BULK_ADD_LIMIT = 500;

export class BulkPurchaseItemDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  primaryQty: number;
}

export class BulkCreatePurchaseItemsDto {
  // The purchase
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
