import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { IsUUID } from 'class-validator';

export class ImportableDeliveriesSelectQueryDto extends SelectOptionsQueryDto {
  @IsUUID('7')
  siteId: string;
}
