import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsUUID } from 'class-validator';

export class UpdateEWayBillThresholdDto {
  @IsUUID('7')
  id: string;

  @IsCurrency()
  threshold: CurrencyAmountDto;
}
