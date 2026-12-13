import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class UpdateOrderChargesDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsCurrency()
  deliveryCharge: CurrencyAmountDto;

  @IsCurrency()
  discountAmount: CurrencyAmountDto;
}
