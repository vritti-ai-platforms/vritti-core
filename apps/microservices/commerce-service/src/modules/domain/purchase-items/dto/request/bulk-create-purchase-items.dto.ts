import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  ValidateNested,
} from 'class-validator';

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

  // The site the items are bought for, one of the purchasing organization's
  @IsUUID()
  siteId: string;

  // The desk the items go to, else each site item's group, else the purchase's
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string | null;

  // Each picked item with its quantity in the item's primary unit
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_ADD_LIMIT)
  @ValidateNested({ each: true })
  @Type(() => BulkPurchaseItemDto)
  items: BulkPurchaseItemDto[];
}
