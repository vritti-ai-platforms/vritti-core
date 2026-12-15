import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsUUID } from 'class-validator';

export class CreateEWayBillThresholdDto {
  // The state the threshold applies to what is sent from
  @IsUUID('7')
  jurisdictionId: string;

  @IsCurrency()
  threshold: CurrencyAmountDto;
}
