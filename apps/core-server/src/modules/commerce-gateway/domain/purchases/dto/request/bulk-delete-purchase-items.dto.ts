import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';
import { BULK_ADD_LIMIT } from './bulk-create-purchase-items.dto';

export class BulkDeletePurchaseItemsDto {
  @ApiProperty({
    type: [String],
    description: 'The purchase items to remove; refused whole unless every one is on the purchase and unallocated',
    maxItems: BULK_ADD_LIMIT,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_ADD_LIMIT)
  @IsUUID('7', { each: true })
  itemIds: string[];
}
