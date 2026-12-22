import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsUUID } from 'class-validator';

export const PURCHASE_ALLOCATION_IDS_LIMIT = 500;

export class PurchaseAllocationIdsDto {
  // The purchase
  @IsUUID('7')
  id: string;

  // Allocations of its items
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(PURCHASE_ALLOCATION_IDS_LIMIT)
  @ArrayUnique()
  @IsUUID('7', { each: true })
  allocationIds: string[];
}
