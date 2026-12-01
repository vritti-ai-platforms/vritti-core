import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsOptional, ValidateNested } from 'class-validator';
import { PurchaseExchangeRateDto } from './purchase-exchange-rate.dto';
import { PurchaseItemIdsDto } from './purchase-item-ids.dto';

export class ReleasePurchaseItemsDto extends PurchaseItemIdsDto {
  @IsOptional()
  @IsArray()
  @ArrayUnique((rate: PurchaseExchangeRateDto) => `${rate.currencyCode}|${rate.toCurrencyCode ?? ''}`)
  @ValidateNested({ each: true })
  @Type(() => PurchaseExchangeRateDto)
  exchangeRates?: PurchaseExchangeRateDto[];
}
