import { PropertyValueEntriesDto } from '@commerce/properties/dto/request/property-value-entries.dto';
import { ApiProperty } from '@nestjs/swagger';
import { ArrayNotEmpty, IsArray, IsUUID } from 'class-validator';

export class BulkSetVariantsPropertyValuesDto extends PropertyValueEntriesDto {
  @ApiProperty({ description: 'The variants of the offering to set the property on', type: [String], format: 'uuid' })
  @IsArray()
  @ArrayNotEmpty()
  @IsUUID('7', { each: true })
  ids: string[];
}
