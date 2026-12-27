import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsPositive, Max } from 'class-validator';

// The most either side of an exchange ratio holds
const MAX_EXCHANGE_UNITS = 2_147_483_647;

// An exchange rate as two whole numbers, like a unit conversion: `fromUnits` of one currency are worth `toUnits` of
// another. No rate is ever sent or stored as a decimal
export class ExchangeRatioDto {
  @ApiProperty({ description: 'Whole units of the currency converted from', example: 100 })
  @IsInt()
  @IsPositive()
  @Max(MAX_EXCHANGE_UNITS)
  fromUnits: number;

  @ApiProperty({ description: 'Whole units of the currency converted into that they are worth', example: 8325 })
  @IsInt()
  @IsPositive()
  @Max(MAX_EXCHANGE_UNITS)
  toUnits: number;
}
