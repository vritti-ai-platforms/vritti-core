import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { MAX_PROPERTY_DECIMAL_PLACES, type PropertyType, PropertyTypeValues } from '@/db/schema';

export class CreatePropertyDto {
  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsCode()
  code: string;

  @Trim({ nullify: false })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsEnum(PropertyTypeValues)
  type: PropertyType;

  // The key of the measure a number is in: a standard code, or an own measure's id
  @IsOptional()
  @IsString()
  @MaxLength(40)
  measure?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_PROPERTY_DECIMAL_PLACES)
  decimalPlaces?: number;

  @IsOptional()
  @IsBoolean()
  isMultiValued?: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  trueLabel?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  falseLabel?: string;
}
