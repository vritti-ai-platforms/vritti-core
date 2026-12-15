import { ArrayMaxSize, ArrayNotEmpty, IsArray, IsDateString, IsUUID, Matches, ValidateIf } from 'class-validator';

export const BULK_DEFAULT_ORDER_DATE_LIMIT = 100;

export class BulkSetPurchaseItemsDefaultOrderDateDto {
  // The purchase
  @IsUUID('7')
  id: string;

  // The purchase items to set it on
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(BULK_DEFAULT_ORDER_DATE_LIMIT)
  @IsUUID('7', { each: true })
  purchaseItemIds: string[];

  // The day the supplier was ordered, not after today at the items' sites; null clears it
  @ValidateIf((_, value) => value !== null)
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'defaultOrderDate must be YYYY-MM-DD' })
  defaultOrderDate: string | null;
}
