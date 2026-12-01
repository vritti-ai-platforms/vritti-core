import { IsOptional, IsUUID } from 'class-validator';
import { ReplenishmentDto } from './replenishment.dto';

export class CreateSiteItemDto extends ReplenishmentDto {
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;

  // A site already carrying the item whose purchasing group the new site item takes when none is given
  @IsOptional()
  @IsUUID('7')
  referenceSiteId?: string;
}
