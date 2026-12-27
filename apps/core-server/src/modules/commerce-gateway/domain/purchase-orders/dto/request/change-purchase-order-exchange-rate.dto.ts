import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';

export class ChangePurchaseOrderExchangeRateDto {
  @ApiProperty({ description: "1 unit of the PO currency in the legal entity's currency", example: 83.5 })
  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  exchangeRate: ExchangeRatioDto;
}
