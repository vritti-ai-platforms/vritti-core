import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsDateString, IsUUID, Matches, ValidateIf } from 'class-validator';

export const BULK_NEEDED_BY_LIMIT = 100;

export class BulkSetPurchaseItemsNeededByDto {
  // The purchase
  @IsUUID('7')
  id: string;

  // The purchase items to set it on
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_NEEDED_BY_LIMIT)
  @IsUUID('7', { each: true })
  purchaseItemIds: string[];

  // The day the items are needed by; null clears it
  @ValidateIf((_, value) => value !== null)
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy: string | null;
}
