import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsNumber,
  IsOptional,
  IsPositive,
  IsUUID,
  Matches,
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

  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  // Each picked item with its quantity in the item's primary unit
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_ADD_LIMIT)
  @ValidateNested({ each: true })
  @Type(() => BulkPurchaseItemDto)
  items: BulkPurchaseItemDto[];

  // The day every item added is needed by
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy?: string;

  // The day the supplier is ordered for every item added, not after today at the site
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'defaultOrderDate must be YYYY-MM-DD' })
  defaultOrderDate?: string;
}
