import { PropertyValueEntriesDto } from '@domain/properties/dto/request/property-value-entries.dto';
import { ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';

export class BulkSetVariantsPropertyValuesDto extends PropertyValueEntriesDto {
  @IsUUID('7')
  offeringId: string;

  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('7', { each: true })
  ids: string[];

  @IsUUID('7')
  propertyId: string;
}
