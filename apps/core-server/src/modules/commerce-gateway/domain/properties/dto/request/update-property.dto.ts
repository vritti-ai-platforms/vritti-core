import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { MAX_PROPERTY_DECIMAL_PLACES } from '../../constants/property-type.constants';

export class UpdatePropertyDto {
  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'Display name, unique within the organization', example: 'Net weight' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @Trim()
  @ApiPropertyOptional({ description: 'What the property tells about a product', type: String, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({
    description: 'NUMBER only: decimal places a value may have. Cannot go down once the property has values.',
    example: 3,
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_PROPERTY_DECIMAL_PLACES)
  decimalPlaces?: number;

  @ApiPropertyOptional({
    description:
      'VALUE_LIST only: whether several values may be held at once. Cannot be turned off once offerings hold values.',
  })
  @IsOptional()
  @IsBoolean()
  isMultiValued?: boolean;

  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'BOOLEAN only: the label shown for yes', example: 'Vegetarian' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  trueLabel?: string;

  @Trim({ nullify: false })
  @ApiPropertyOptional({ description: 'BOOLEAN only: the label shown for no', example: 'Non-vegetarian' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  falseLabel?: string;
}
