import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { ReplenishmentDto } from './replenishment.dto';

export class CreateLeSiteItemDto extends ReplenishmentDto {
  @ApiPropertyOptional({
    description:
      "The active purchasing group that buys the item at the site; the organization's default group when omitted",
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  purchasingGroupId?: string;
}
