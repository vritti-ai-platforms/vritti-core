import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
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
  @ApiProperty({ description: 'The figure as typed, a decimal string', example: '1.5' })
  @IsNumberString()
  number: string;

  @ApiPropertyOptional({
    description: "A unit of the property's unit group; required when the property has one, refused otherwise",
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  uomId?: string;
}

export class PropertyValueEntriesDto {
  @ApiPropertyOptional({
    description:
      'VALUE_LIST: the values held, by id. Also accepted for any typed property to keep values it already has.',
    type: [String],
    format: 'uuid',
  })
  @IsOptional()
  @IsArray()
  @IsUUID('7', { each: true })
  valueIds?: string[];

  @ApiPropertyOptional({
    description: 'NUMBER: the figures held, each with its unit where the property measures in a unit group',
    type: [NumberPropertyValueEntryDto],
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => NumberPropertyValueEntryDto)
  numbers?: NumberPropertyValueEntryDto[];

  @ApiPropertyOptional({ description: 'DATE: the dates held, as YYYY-MM-DD', type: [String], example: ['2027-03-12'] })
  @IsOptional()
  @IsArray()
  @IsDateString({ strict: true }, { each: true })
  dates?: string[];

  @ApiPropertyOptional({ description: 'BOOLEAN: yes or no' })
  @IsOptional()
  @IsBoolean()
  boolean?: boolean;

  @Trim()
  @ApiPropertyOptional({
    description: 'TEXT: the free text held; null or empty clears it',
    type: String,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  text?: string | null;
}
