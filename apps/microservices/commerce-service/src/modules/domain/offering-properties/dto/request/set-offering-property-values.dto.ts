import { PropertyValueEntriesDto } from '@domain/properties/dto/request/property-value-entries.dto';
import { IsUUID } from 'class-validator';

export class SetOfferingPropertyValuesDto extends PropertyValueEntriesDto {
  @IsUUID('7')
  offeringId: string;

  @IsUUID('7')
  propertyId: string;
}
