import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';

export class UpdateEWayBillThresholdDto {
  @ApiProperty({ type: CurrencyAmountDto, description: 'Consignment value from which an e-way bill is needed' })
  @IsCurrency()
  threshold: CurrencyAmountDto;
}
