import { Trim } from '@vritti/api-sdk/decorators';
import { IsDateString, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Matches } from 'class-validator';

export class PurchaseItemFieldsDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsUUID()
  siteId: string;

  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  primaryQty: number;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy?: string;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'defaultOrderDate must be YYYY-MM-DD' })
  // The day the supplier was ordered, not after today; the item's new allocations take it as their order date
  defaultOrderDate?: string;

  @Trim()
  @IsOptional()
  @IsString()
  notes?: string | null;
}
