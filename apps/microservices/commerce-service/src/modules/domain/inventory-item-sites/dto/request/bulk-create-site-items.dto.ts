import { IsOptional, IsUUID } from 'class-validator';
import { BulkSiteItemsDto } from './bulk-site-items.dto';

export class BulkCreateSiteItemsDto extends BulkSiteItemsDto {
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;
}
