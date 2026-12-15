import { ApiProperty } from '@nestjs/swagger';
import { CurrencyAmountDto } from '@vritti/api-sdk/money';

export class EWayBillThresholdJurisdictionResponseDto {
  @ApiProperty({ description: 'Tax jurisdiction ID' })
  id: string;

  @ApiProperty({ example: 'Telangana' })
  name: string;
}

export class EWayBillThresholdResponseDto {
  @ApiProperty({ description: 'Threshold ID' })
  id: string;

  @ApiProperty({ type: EWayBillThresholdJurisdictionResponseDto, description: 'The state it applies to' })
  jurisdiction: EWayBillThresholdJurisdictionResponseDto;

  @ApiProperty({ type: CurrencyAmountDto })
  threshold: CurrencyAmountDto;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  updatedAt: string;
}

export class EWayBillThresholdDefaultResponseDto {
  @ApiProperty({ type: CurrencyAmountDto, description: 'The statutory threshold, used in a state without its own' })
  threshold: CurrencyAmountDto;
}

export class CreatedEWayBillThresholdResponseDto {
  @ApiProperty({ description: 'The new threshold' })
  id: string;
}
