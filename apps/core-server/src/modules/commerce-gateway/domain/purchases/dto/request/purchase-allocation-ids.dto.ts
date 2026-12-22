import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export const PURCHASE_ALLOCATION_IDS_LIMIT = 500;

export class PurchaseAllocationIdsDto {
  @ApiProperty({
    type: [String],
    description: "Allocations of the purchase's items to act on, each once",
    maxItems: PURCHASE_ALLOCATION_IDS_LIMIT,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(PURCHASE_ALLOCATION_IDS_LIMIT)
  @ArrayUnique()
  @IsUUID('7', { each: true })
  allocationIds: string[];
}
