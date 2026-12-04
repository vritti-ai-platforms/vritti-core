import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class PurchasingGroupChoiceDto {
  @ApiProperty({ description: 'The active purchasing group that buys the item for the site', format: 'uuid' })
  @IsUUID('7')
  purchasingGroupId: string;
}
