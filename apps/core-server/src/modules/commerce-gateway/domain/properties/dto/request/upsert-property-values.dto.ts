import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import { IsArray, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';

export class PropertyListValueInputDto {
  @ApiPropertyOptional({ description: 'The value to keep; leave out for a new value', format: 'uuid' })
  @IsOptional()
  @IsUUID('7')
  id?: string;

  @Trim({ nullify: false })
  @ApiProperty({
    description: 'Code unique within the property. Fixed once an offering or variant holds the value.',
    example: 'royal-canin',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsCode()
  code: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'The value as shown, unique within the property', example: 'Royal Canin' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  value: string;
}

export class UpsertPropertyValuesDto {
  @ApiProperty({
    description:
      'The whole list in display order. A value left out is removed, unless an offering or variant holds it.',
    type: [PropertyListValueInputDto],
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PropertyListValueInputDto)
  values: PropertyListValueInputDto[];
}
