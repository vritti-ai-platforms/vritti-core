import { SelectOptionsQueryDto } from '@vritti/api-sdk/select';
import { IsUUID } from 'class-validator';

export class PropertyValuesSelectQueryDto extends SelectOptionsQueryDto {
  @IsUUID('7')
  propertyId: string;
}
