import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { ManualReplenishmentDto, ReorderPointReplenishmentDto } from './replenishment.dto';

const PURCHASING_GROUP = {
  description:
    "The active purchasing group that buys the item at the site; the organization's default group when omitted",
  format: 'uuid',
};

export class ManualCreateSiteItemDto extends ManualReplenishmentDto {
  @ApiPropertyOptional(PURCHASING_GROUP)
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;
}

export class ReorderPointCreateSiteItemDto extends ReorderPointReplenishmentDto {
  @ApiPropertyOptional(PURCHASING_GROUP)
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;
}

export type CreateSiteItemDto = ManualCreateSiteItemDto | ReorderPointCreateSiteItemDto;

export const CREATE_SITE_ITEM_DTOS = {
  MANUAL: ManualCreateSiteItemDto,
  REORDER_POINT: ReorderPointCreateSiteItemDto,
} as const;
