import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';

export class CreatePurchaseAllocationsFromPreferredDto {
  @ApiProperty({ type: [String], description: 'Items of the purchase to allocate to their preferred suppliers' })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsUUID('7', { each: true })
  purchaseItemIds: string[];
}
