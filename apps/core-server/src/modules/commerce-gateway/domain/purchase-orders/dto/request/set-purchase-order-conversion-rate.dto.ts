import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';

export class SetPurchaseOrderConversionRateDto {
  @ApiProperty({ description: "One of the supplier's currencies other than the PO's (ISO 4217)", example: 'USD' })
  @IsCurrencyCode()
  currencyCode: string;

  @ApiProperty({
    description: '1 unit of currencyCode in the PO currency; re-converts the lines priced in it',
    type: () => ExchangeRatioDto,
  })
  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  rate: ExchangeRatioDto;
}
