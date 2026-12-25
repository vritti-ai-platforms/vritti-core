import { PropertyValueEntriesDto } from '@domain/properties/dto/request/property-value-entries.dto';
import { IsUUID } from 'class-validator';

export class SetVariantPropertyValuesDto extends PropertyValueEntriesDto {
  @IsUUID('7')
  id: string;

  @IsUUID('7')
  propertyId: string;
}
