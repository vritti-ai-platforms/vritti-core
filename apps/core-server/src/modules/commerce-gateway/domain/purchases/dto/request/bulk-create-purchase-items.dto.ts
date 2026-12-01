import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
    description: "Purchasing group the items go to; else each site item's group, else the purchase's",
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string | null;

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
}
