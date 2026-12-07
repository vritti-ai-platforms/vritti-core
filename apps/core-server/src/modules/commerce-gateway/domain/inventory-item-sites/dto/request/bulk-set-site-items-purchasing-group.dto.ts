import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { BulkSiteItemsDto } from './bulk-site-items.dto';

export class BulkSetSiteItemsPurchasingGroupDto extends BulkSiteItemsDto {
  @ApiProperty({ description: 'The active purchasing group that buys the items for the site', format: 'uuid' })
  @IsUUID('7')
  purchasingGroupId: string;
}
