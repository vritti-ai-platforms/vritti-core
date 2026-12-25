import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class AddDeliveringSiteInternalDto {
  @ApiProperty({ description: 'Site ID (any legal entity of the organization)', example: 'uuid-here' })
  @IsUUID('7')
  siteId: string;
}
