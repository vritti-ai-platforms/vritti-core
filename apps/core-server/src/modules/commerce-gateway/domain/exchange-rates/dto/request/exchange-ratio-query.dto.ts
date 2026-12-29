import { ApiProperty } from '@nestjs/swagger';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { IsDateString, IsIn } from 'class-validator';

export const EXCHANGE_RATE_USAGES = ['PURCHASING', 'SALES', 'INVOICE', 'CUSTOMS'] as const;
export type ExchangeRateUsage = (typeof EXCHANGE_RATE_USAGES)[number];

export class ExchangeRatioQueryDto {
  @ApiProperty({
    description: 'The kind of document converting, which picks the rate type',
    enum: EXCHANGE_RATE_USAGES,
  })
  @IsIn(EXCHANGE_RATE_USAGES)
  usage: ExchangeRateUsage;

  @ApiProperty({ description: 'Currency converted from (ISO 4217)', example: 'USD' })
  @IsCurrencyCode()
  fromCurrencyCode: string;

  @ApiProperty({ description: 'Currency converted into (ISO 4217)', example: 'INR' })
  @IsCurrencyCode()
  toCurrencyCode: string;

  @ApiProperty({ description: 'The day the rate has to be in force on (ISO date)', example: '2027-01-10' })
  @IsDateString()
  onDate: string;
}

export class ExchangeRatioLookupResponseDto {
  @ApiProperty({
    description:
      'fromUnits of the currency converted from are worth toUnits of the other; null when the organization keeps no rate for them on that day',
    nullable: true,
    example: { fromUnits: 4, toUnits: 333 },
  })
  ratio: { fromUnits: number; toUnits: number } | null;
}
