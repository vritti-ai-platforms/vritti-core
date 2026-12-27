import { ApiPropertyOptional } from '@nestjs/swagger';
import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsBoolean, IsIn, IsOptional, IsUUID } from 'class-validator';
import { ManualReplenishmentDto, ReorderPointReplenishmentDto } from './replenishment.dto';
import { PRICE_CONTROLS, type PriceControl } from './set-valuation.dto';

const PURCHASING_GROUP = {
  description:
    "The active purchasing group that buys the item at the site; the organization's default group when omitted",
  format: 'uuid',
};

const PRICE_CONTROL = {
  description: "How the item is valued at the site; the legal entity's default price control when omitted",
  enum: PRICE_CONTROLS,
};

const VALUED_PER_BATCH = {
  description:
    "Whether stock leaves at each batch's own cost instead of the valuation price; only for an item tracked by lot or serial number and kept at a moving average",
  example: false,
};

const VALUATION_PRICE = {
  type: CurrencyAmountDto,
  description:
    "What one stock unit is worth to begin with, in the legal entity's currency; needed for a standard price, and a moving average takes its first receipt's when omitted",
};

export class ManualCreateSiteItemDto extends ManualReplenishmentDto {
  @ApiPropertyOptional(PURCHASING_GROUP)
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  @ApiPropertyOptional(PRICE_CONTROL)
  @IsOptional()
  @IsIn(PRICE_CONTROLS)
  priceControl?: PriceControl;

  @ApiPropertyOptional(VALUED_PER_BATCH)
  @IsOptional()
  @IsBoolean()
  valuedPerBatch?: boolean;

  @ApiPropertyOptional(VALUATION_PRICE)
  @IsOptional()
  @IsCurrency()
  valuationPrice?: CurrencyAmountDto;
}

export class ReorderPointCreateSiteItemDto extends ReorderPointReplenishmentDto {
  @ApiPropertyOptional(PURCHASING_GROUP)
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  @ApiPropertyOptional(PRICE_CONTROL)
  @IsOptional()
  @IsIn(PRICE_CONTROLS)
  priceControl?: PriceControl;

  @ApiPropertyOptional(VALUED_PER_BATCH)
  @IsOptional()
  @IsBoolean()
  valuedPerBatch?: boolean;

  @ApiPropertyOptional(VALUATION_PRICE)
  @IsOptional()
  @IsCurrency()
  valuationPrice?: CurrencyAmountDto;
}

export type CreateSiteItemDto = ManualCreateSiteItemDto | ReorderPointCreateSiteItemDto;

export const CREATE_SITE_ITEM_DTOS = {
  MANUAL: ManualCreateSiteItemDto,
  REORDER_POINT: ReorderPointCreateSiteItemDto,
} as const;
