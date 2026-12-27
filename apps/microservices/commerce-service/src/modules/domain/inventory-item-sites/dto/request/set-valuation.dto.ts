import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsBoolean, IsEnum, IsUUID } from 'class-validator';
import { type PriceControl, PriceControlValues } from '@/db/schema';

export class SetValuationDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsEnum(PriceControlValues)
  priceControl: PriceControl;

  // Whether stock leaves at each batch's own cost instead of the valuation price
  @IsBoolean()
  valuedPerBatch: boolean;

  // The price of one stock unit, in the legal entity's currency
  @IsCurrency()
  valuationPrice: CurrencyAmountDto;
}
