import { IsOptional, IsUUID } from 'class-validator';
import { ReplenishmentMethodValues } from '@/db/schema';
import { ManualReplenishmentDto, ReorderPointReplenishmentDto } from './replenishment.dto';

export class ManualCreateSiteItemDto extends ManualReplenishmentDto {
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  // A site already carrying the item whose purchasing group the new site item takes when none is given
  @IsOptional()
  @IsUUID('7')
  referenceSiteId?: string;
}

export class ReorderPointCreateSiteItemDto extends ReorderPointReplenishmentDto {
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  // A site already carrying the item whose purchasing group the new site item takes when none is given
  @IsOptional()
  @IsUUID('7')
  referenceSiteId?: string;
}

export type CreateSiteItemDto = ManualCreateSiteItemDto | ReorderPointCreateSiteItemDto;

export const CREATE_SITE_ITEM_DTOS = {
  [ReplenishmentMethodValues.MANUAL]: ManualCreateSiteItemDto,
  [ReplenishmentMethodValues.REORDER_POINT]: ReorderPointCreateSiteItemDto,
} as const;
