import { ApiProperty } from '@nestjs/swagger';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { IsNumber, IsPositive } from 'class-validator';

export class PurchaseExchangeRateDto {
  @ApiProperty({ description: 'Currency the rate converts (ISO 4217)', example: 'USD' })
  @IsCurrencyCode()
  currencyCode: string;

  @ApiProperty({ description: "1 unit of that currency in the legal entity's currency", example: 83.25 })
  @IsNumber({ maxDecimalPlaces: 6 })
  @IsPositive()
  rate: number;
}
