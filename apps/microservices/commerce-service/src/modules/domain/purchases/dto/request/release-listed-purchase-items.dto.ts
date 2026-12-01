import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { PurchaseExchangeRateDto } from './purchase-exchange-rate.dto';
import { PURCHASE_ITEM_IDS_LIMIT } from './purchase-item-ids.dto';

export class ReleaseListedPurchaseItemsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(PURCHASE_ITEM_IDS_LIMIT)
  @ArrayUnique()
  @IsUUID('7', { each: true })
  purchaseItemIds: string[];

  @IsOptional()
  @IsArray()
  @ArrayUnique((rate: PurchaseExchangeRateDto) => `${rate.currencyCode}|${rate.toCurrencyCode ?? ''}`)
  @ValidateNested({ each: true })
  @Type(() => PurchaseExchangeRateDto)
  exchangeRates?: PurchaseExchangeRateDto[];
}
