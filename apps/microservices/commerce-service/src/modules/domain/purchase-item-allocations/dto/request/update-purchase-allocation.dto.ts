import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsBoolean, IsDateString, IsNumber, IsOptional, IsPositive, IsUUID, Matches, Min } from 'class-validator';

export class UpdatePurchaseAllocationDto {
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  allocationId: string;

  @IsOptional()
  @IsUUID('7')
  uomId?: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  // The quantity in the item's primary unit; the unit it is ordered in must take it exactly
  primaryQty?: number;

  @IsOptional()
  @IsCurrency()
  unitPrice?: CurrencyAmountDto | null;

  // Whether the price, breaks included, is for what the goods hold (a kilogram of fat) instead of the goods themselves
  @IsOptional()
  @IsBoolean()
  pricedByContent?: boolean;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeBuyQty?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeFreeQty?: number | null;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'orderDate must be YYYY-MM-DD' })
  // The day the supplier was ordered, not after today; null clears it
  orderDate?: string | null;
}
