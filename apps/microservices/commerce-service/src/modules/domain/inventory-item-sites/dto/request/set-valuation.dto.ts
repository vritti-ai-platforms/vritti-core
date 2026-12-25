import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsEnum, IsUUID } from 'class-validator';
import { type PriceControl, PriceControlValues } from '@/db/schema';

export class SetValuationDto {
  @IsUUID('7')
  inventoryItemId: string;

  @IsEnum(PriceControlValues)
  priceControl: PriceControl;

  // The price of one stock unit, in the legal entity's currency
  @IsCurrency()
  valuationPrice: CurrencyAmountDto;
}
