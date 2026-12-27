import { CurrencyAmountDto, IsCurrency } from '@vritti/api-sdk/money';
import { IsBoolean, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { type PriceControl, PriceControlValues, ReplenishmentMethodValues } from '@/db/schema';
import { ManualReplenishmentDto, ReorderPointReplenishmentDto } from './replenishment.dto';

export class ManualCreateSiteItemDto extends ManualReplenishmentDto {
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  // A site already carrying the item whose purchasing group the new site item takes when none is given
  @IsOptional()
  @IsUUID('7')
  referenceSiteId?: string;

  // How the item is valued at the site; what is left out follows the legal entity
  @IsOptional()
  @IsEnum(PriceControlValues)
  priceControl?: PriceControl;

  @IsOptional()
  @IsBoolean()
  valuedPerBatch?: boolean;

  @IsOptional()
  @IsCurrency()
  valuationPrice?: CurrencyAmountDto;
}

export class ReorderPointCreateSiteItemDto extends ReorderPointReplenishmentDto {
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  // A site already carrying the item whose purchasing group the new site item takes when none is given
  @IsOptional()
  @IsUUID('7')
  referenceSiteId?: string;

  // How the item is valued at the site; what is left out follows the legal entity
  @IsOptional()
  @IsEnum(PriceControlValues)
  priceControl?: PriceControl;

  @IsOptional()
  @IsBoolean()
  valuedPerBatch?: boolean;

  @IsOptional()
  @IsCurrency()
  valuationPrice?: CurrencyAmountDto;
}

export type CreateSiteItemDto = ManualCreateSiteItemDto | ReorderPointCreateSiteItemDto;

export const CREATE_SITE_ITEM_DTOS = {
  [ReplenishmentMethodValues.MANUAL]: ManualCreateSiteItemDto,
  [ReplenishmentMethodValues.REORDER_POINT]: ReorderPointCreateSiteItemDto,
} as const;
