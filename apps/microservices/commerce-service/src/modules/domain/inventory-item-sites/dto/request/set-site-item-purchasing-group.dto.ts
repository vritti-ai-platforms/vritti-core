import { IsUUID, ValidateIf } from 'class-validator';
import { SiteItemRefDto } from './site-item-ref.dto';

export class SetSiteItemPurchasingGroupDto extends SiteItemRefDto {
  // Null clears the group
  @ValidateIf((_, value) => value !== null)
  @IsUUID('7')
  purchasingGroupId: string | null;
}
