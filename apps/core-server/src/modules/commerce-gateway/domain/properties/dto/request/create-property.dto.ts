import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import {
  MAX_PROPERTY_DECIMAL_PLACES,
  PROPERTY_TYPES,
  type PropertyType,
} from '../../constants/property-type.constants';

export class CreatePropertyDto {
  @Trim({ nullify: false })
  @ApiProperty({ description: 'Unique code within the organization', example: 'weight' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsCode()
  code: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Display name, unique within the organization', example: 'Weight' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @Trim()
  @ApiPropertyOptional({ description: 'What the property tells about a product', type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiProperty({
    description:
      'What kind of value the property holds: free TEXT, a NUMBER, a BOOLEAN, a DATE or one of a VALUE_LIST. Fixed once created.',
    enum: PROPERTY_TYPES,
    example: 'NUMBER',
  })
  @IsIn(PROPERTY_TYPES)
  type: PropertyType;

  @ApiPropertyOptional({
    description:
      'NUMBER only: the physical unit group (weight, volume, length) the number is measured in. Each value then carries a unit of that group. Leave out for a plain number.',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID('7')
  uomDimensionId?: string;

  @ApiPropertyOptional({
    description: `NUMBER only, and required for it: how many decimal places a value may have, 0 to ${MAX_PROPERTY_DECIMAL_PLACES}.`,
    example: 2,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_PROPERTY_DECIMAL_PLACES)
  decimalPlaces?: number;

  @ApiPropertyOptional({
    description: 'VALUE_LIST only: whether an offering or variant may hold several of the values at once.',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  isMultiValued?: boolean;

  @Trim()
  @ApiPropertyOptional({ description: 'BOOLEAN only, and required for it: the label shown for yes', example: 'Yes' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  trueLabel?: string;

  @Trim()
  @ApiPropertyOptional({ description: 'BOOLEAN only, and required for it: the label shown for no', example: 'No' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  falseLabel?: string;
}
