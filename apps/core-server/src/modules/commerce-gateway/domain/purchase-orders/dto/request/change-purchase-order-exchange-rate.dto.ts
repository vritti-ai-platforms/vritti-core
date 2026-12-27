import { ExchangeRatioDto } from '@commerce/purchase-orders/dto/request/exchange-ratio.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsOptional, ValidateNested } from 'class-validator';

export class ChangePurchaseOrderExchangeRateDto {
  @ApiProperty({ description: "1 unit of the PO currency in the legal entity's currency", example: 83.5 })
  @ValidateNested()
  @Type(() => ExchangeRatioDto)
  exchangeRate: ExchangeRatioDto;

  @ApiPropertyOptional({
    description:
      "Whether goods receipts of the order take its rate; when not, each takes the organization's rate on the day it arrives",
  })
  @IsOptional()
  @IsBoolean()
  exchangeRateFixed?: boolean;
}
