import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsBoolean, IsDateString, IsNumber, IsOptional, IsPositive, IsUUID, Matches, Min } from 'class-validator';

export class CreatePurchaseAllocationDto {
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  purchaseItemId: string;

  @IsUUID('7')
  supplierId: string;

  @IsUUID('7')
  uomId: string;

  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  // The quantity in the item's primary unit; the unit it is ordered in must take it exactly
  primaryQty: number;

  @IsOptional()
  @IsCurrency()
  // The price per unit as entered; left out, the supplier's price on the order date is taken
  unitPrice?: CurrencyAmountDto;

  // Whether the price, breaks included, is for what the goods hold (a kilogram of fat) instead of the goods themselves
  @IsOptional()
  @IsBoolean()
  pricedByContent?: boolean;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeBuyQty?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 })
  @Min(0)
  schemeFreeQty?: number;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'orderDate must be YYYY-MM-DD' })
  // The day the supplier was ordered, not after today; left out, the item's default order date
  orderDate?: string;
}
