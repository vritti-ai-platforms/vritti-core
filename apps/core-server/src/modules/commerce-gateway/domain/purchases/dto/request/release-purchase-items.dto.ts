import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsOptional, ValidateNested } from 'class-validator';
import { PurchaseExchangeRateDto } from './purchase-exchange-rate.dto';
import { PurchaseItemIdsDto } from './purchase-item-ids.dto';

export class ReleasePurchaseItemsDto extends PurchaseItemIdsDto {
  @ApiPropertyOptional({
    type: [PurchaseExchangeRateDto],
    description:
      "Rates for the draft POs the release opens in a currency other than the legal entity's, one per currency and legal entity currency (see release-preview ratesNeeded)",
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique((rate: PurchaseExchangeRateDto) => `${rate.currencyCode}|${rate.toCurrencyCode ?? ''}`)
  @ValidateNested({ each: true })
  @Type(() => PurchaseExchangeRateDto)
  exchangeRates?: PurchaseExchangeRateDto[];
}
