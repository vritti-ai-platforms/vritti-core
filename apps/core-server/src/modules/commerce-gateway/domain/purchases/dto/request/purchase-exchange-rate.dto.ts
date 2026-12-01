import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { IsNumber, IsOptional, IsPositive } from 'class-validator';

export class PurchaseExchangeRateDto {
  @ApiProperty({ description: 'Currency the rate converts (ISO 4217)', example: 'USD' })
  @IsCurrencyCode()
  currencyCode: string;

  @ApiPropertyOptional({
    description:
      "Legal entity currency the rate converts into (ISO 4217); needed where the release's legal entities differ in currency",
    example: 'INR',
  })
  @IsOptional()
  @IsCurrencyCode()
  toCurrencyCode?: string;

  @ApiProperty({ description: "1 unit of that currency in the legal entity's currency", example: 83.25 })
  @IsNumber({ maxDecimalPlaces: 6 })
  @IsPositive()
  rate: number;
}
