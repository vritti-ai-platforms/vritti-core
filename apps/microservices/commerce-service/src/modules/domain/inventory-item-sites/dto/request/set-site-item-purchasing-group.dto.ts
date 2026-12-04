import { IsUUID } from 'class-validator';
import { SiteItemRefDto } from './site-item-ref.dto';

export class SetSiteItemPurchasingGroupDto extends SiteItemRefDto {
  @IsUUID('7')
  purchasingGroupId: string;
}
