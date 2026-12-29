import { ApiProperty } from '@nestjs/swagger';
import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { IsUUID } from 'class-validator';

export class ImportableDeliveriesSelectQueryDto extends SelectOptionsQueryDto {
  @ApiProperty({ description: 'The site the deliveries arrive at', format: 'uuid' })
  @IsUUID('7')
  siteId: string;
}
