import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, ValidateNested } from 'class-validator';
import { BULK_ADD_LIMIT, BulkPurchaseItemDto } from './bulk-create-purchase-items.dto';

export class BulkCreateSitePurchaseItemsDto {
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
