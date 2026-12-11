import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';

export class CreatePurchaseAllocationsFromPreferredDto {
  @IsUUID('7')
  id: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsUUID('7', { each: true })
  purchaseItemIds: string[];
}
