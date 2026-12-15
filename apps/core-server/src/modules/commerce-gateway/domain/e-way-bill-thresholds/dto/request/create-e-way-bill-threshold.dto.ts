import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsUUID } from 'class-validator';

export class CreateEWayBillThresholdDto {
  @ApiProperty({ description: 'The state (tax jurisdiction) the threshold applies to consignments sent from' })
  @IsUUID('7')
  jurisdictionId: string;

  @ApiProperty({ type: CurrencyAmountDto, description: 'Consignment value from which an e-way bill is needed' })
  @IsCurrency()
  threshold: CurrencyAmountDto;
}
