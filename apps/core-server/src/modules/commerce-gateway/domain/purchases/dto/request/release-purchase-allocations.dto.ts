import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsOptional, ValidateNested } from 'class-validator';
import { PurchaseAllocationIdsDto } from './purchase-allocation-ids.dto';
import { PurchaseExchangeRateDto } from './purchase-exchange-rate.dto';

export class ReleasePurchaseAllocationsDto extends PurchaseAllocationIdsDto {
  @ApiPropertyOptional({
    type: [PurchaseExchangeRateDto],
    description:
      "Rates for the draft POs the release opens in a currency other than the legal entity's, one per currency and legal entity currency (see allocations/release-preview ratesNeeded)",
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique((rate: PurchaseExchangeRateDto) => `${rate.currencyCode}|${rate.toCurrencyCode ?? ''}`)
  @ValidateNested({ each: true })
  @Type(() => PurchaseExchangeRateDto)
  exchangeRates?: PurchaseExchangeRateDto[];
}
