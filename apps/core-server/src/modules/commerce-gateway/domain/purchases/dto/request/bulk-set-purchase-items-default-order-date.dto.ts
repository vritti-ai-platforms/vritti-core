import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsDateString, IsUUID, Matches, ValidateIf } from 'class-validator';

export const BULK_DEFAULT_ORDER_DATE_LIMIT = 100;

export class BulkSetPurchaseItemsDefaultOrderDateDto {
  @ApiProperty({
    type: [String],
    description: "The purchase items to set it on, the caller's purchasing groups' only",
    maxItems: BULK_DEFAULT_ORDER_DATE_LIMIT,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_DEFAULT_ORDER_DATE_LIMIT)
  @IsUUID('7', { each: true })
  purchaseItemIds: string[];

  @ApiProperty({
    type: String,
    description:
      "Day the supplier was ordered (YYYY-MM-DD), not after today at the items' sites; null clears it. Each item's unreleased allocations that kept its old default move with it, those priced from the supplier's list priced again on their new day",
    nullable: true,
    example: '2026-12-10',
  })
  @ValidateIf((_, value) => value !== null)
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'defaultOrderDate must be YYYY-MM-DD' })
  defaultOrderDate: string | null;
}
