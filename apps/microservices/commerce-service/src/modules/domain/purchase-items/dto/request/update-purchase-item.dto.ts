import { Trim } from '@vritti/api-sdk/decorators';
import { IsDateString, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Matches, ValidateIf } from 'class-validator';

export class UpdatePurchaseItemDto {
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  itemId: string;

  @ValidateIf((_, value) => value !== undefined)
  @IsUUID('7')
  purchasingGroupId?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  primaryQty?: number;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'neededBy must be YYYY-MM-DD' })
  neededBy?: string | null;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'defaultOrderDate must be YYYY-MM-DD' })
  // The day the supplier was ordered, not after today; null clears it
  defaultOrderDate?: string | null;

  @Trim()
  @IsOptional()
  @IsString()
  notes?: string | null;
}
