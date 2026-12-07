import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsNumber, IsOptional, IsPositive, IsString, MaxLength, MinLength } from 'class-validator';

export class CreatePackagingTypeDto {
  @Trim({ nullify: false })
  @ApiProperty({ description: 'Unique code within the organization', example: 'box-small' })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  @IsCode()
  code: string;

  @Trim({ nullify: false })
  @ApiProperty({ description: 'Display name, unique within the organization', example: 'Small box' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiProperty({
    description: 'Length in centimetres (cm), greater than 0 with up to 3 decimals',
    type: Number,
    example: 30,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  length: number;

  @ApiProperty({
    description: 'Width in centimetres (cm), greater than 0 with up to 3 decimals',
    type: Number,
    example: 20,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  width: number;

  @ApiProperty({
    description: 'Height in centimetres (cm), greater than 0 with up to 3 decimals',
    type: Number,
    example: 10,
  })
  @IsNumber({ maxDecimalPlaces: 3 })
  @IsPositive()
  height: number;

  @ApiPropertyOptional({ description: 'Whether the packaging type can be chosen for new packages', default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
