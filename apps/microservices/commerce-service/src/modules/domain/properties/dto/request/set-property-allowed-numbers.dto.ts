import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsUUID, ValidateNested } from 'class-validator';
import { NumberPropertyValueEntryDto } from './property-value-entries.dto';

export const MAX_ALLOWED_NUMBERS = 500;

export class SetPropertyAllowedNumbersDto {
  @IsUUID('7')
  propertyId: string;

  @IsBoolean()
  allowsOtherValues: boolean;

  @IsArray()
  @ArrayMaxSize(MAX_ALLOWED_NUMBERS)
  @ValidateNested({ each: true })
  @Type(() => NumberPropertyValueEntryDto)
  numbers: NumberPropertyValueEntryDto[];
}
