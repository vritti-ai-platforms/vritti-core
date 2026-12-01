import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayNotEmpty, ArrayUnique, IsArray, IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { PurchaseExchangeRateDto } from './purchase-exchange-rate.dto';
import { PURCHASE_ITEM_IDS_LIMIT } from './purchase-item-ids.dto';

export class ReleaseListedPurchaseItemsDto {
  @ApiProperty({
    type: [String],
    description: 'The purchase items to release, of any Open purchases, each once',
    maxItems: PURCHASE_ITEM_IDS_LIMIT,
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(PURCHASE_ITEM_IDS_LIMIT)
  @ArrayUnique()
  @IsUUID('7', { each: true })
  purchaseItemIds: string[];

  @ApiPropertyOptional({
    type: [PurchaseExchangeRateDto],
    description:
      "Rates for the draft POs the release opens in a currency other than the legal entity's, one per currency and legal entity currency (asked for by a 400 Exchange Rate Required)",
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique((rate: PurchaseExchangeRateDto) => `${rate.currencyCode}|${rate.toCurrencyCode ?? ''}`)
  @ValidateNested({ each: true })
  @Type(() => PurchaseExchangeRateDto)
  exchangeRates?: PurchaseExchangeRateDto[];
}
