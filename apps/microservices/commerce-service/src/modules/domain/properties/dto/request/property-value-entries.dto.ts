import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsNumberString,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class NumberPropertyValueEntryDto {
  @IsNumberString()
  number: string;

  @IsOptional()
  @IsUUID('7')
  uomId?: string;
}

export class PropertyValueEntriesDto {
  @IsOptional()
  @IsArray()
  @IsUUID('7', { each: true })
  valueIds?: string[];

  @IsOptional()
  @IsArray()
  @IsUUID('7', { each: true })
  allowedNumberIds?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NumberPropertyValueEntryDto)
  numbers?: NumberPropertyValueEntryDto[];

  @IsOptional()
  @IsArray()
  @IsDateString({ strict: true }, { each: true })
  dates?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(2)
  @IsBoolean({ each: true })
  booleans?: boolean[];

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(5000)
  text?: string | null;
}
