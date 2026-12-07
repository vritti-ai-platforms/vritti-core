import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { BulkSiteItemsDto } from './bulk-site-items.dto';

export class BulkCreateSiteItemsDto extends BulkSiteItemsDto {
  @ApiPropertyOptional({
    description: "The active purchasing group that buys the items at the site; the organization's default when omitted",
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;
}
