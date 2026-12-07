import { IsUUID } from 'class-validator';
import { BulkSiteItemsDto } from './bulk-site-items.dto';

export class BulkSetSiteItemsPurchasingGroupDto extends BulkSiteItemsDto {
  @IsUUID('7')
  purchasingGroupId: string;
}
