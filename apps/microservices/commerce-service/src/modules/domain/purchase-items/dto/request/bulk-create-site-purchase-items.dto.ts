import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsDateString,
  IsOptional,
  IsUUID,
  Matches,
  ValidateNested,
} from 'class-validator';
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

  // The day every item added is needed by
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy?: string;
}
