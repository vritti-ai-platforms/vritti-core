import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsOptional, ValidateNested } from 'class-validator';
import { PurchaseAllocationIdsDto } from './purchase-allocation-ids.dto';
import { PurchaseExchangeRateDto } from './purchase-exchange-rate.dto';

export class ReleasePurchaseAllocationsDto extends PurchaseAllocationIdsDto {
  @IsOptional()
  @IsArray()
  @ArrayUnique((rate: PurchaseExchangeRateDto) => `${rate.currencyCode}|${rate.toCurrencyCode ?? ''}`)
  @ValidateNested({ each: true })
  @Type(() => PurchaseExchangeRateDto)
  exchangeRates?: PurchaseExchangeRateDto[];
}
