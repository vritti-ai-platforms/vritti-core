import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
  @ApiProperty({ description: 'Inventory item ID' })
  @IsUUID('7')
  inventoryItemId: string;

  @ApiProperty({ description: "Quantity to buy, in the item's primary unit", example: 400 })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  primaryQty: number;
}

export class BulkCreatePurchaseItemsDto {
  @ApiProperty({ description: "Site the items are bought for, one of the purchasing organization's" })
  @IsUUID('7')
  siteId: string;

  @ApiPropertyOptional({
    description: "Purchasing group the items go to, one of the caller's; else each site item's group",
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  @ApiProperty({
    type: [BulkPurchaseItemDto],
    description: 'Each picked item with its quantity; every item at most once',
    maxItems: BULK_ADD_LIMIT,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_ADD_LIMIT)
  @ValidateNested({ each: true })
  @Type(() => BulkPurchaseItemDto)
  items: BulkPurchaseItemDto[];

  @ApiPropertyOptional({ description: 'Day every item added is needed by (YYYY-MM-DD)', example: '2026-12-30' })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy?: string;

  @ApiPropertyOptional({
    description: 'Day the supplier is ordered for every item added (YYYY-MM-DD), not after today at the site',
    example: '2026-12-10',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'defaultOrderDate must be YYYY-MM-DD' })
  defaultOrderDate?: string;
}
