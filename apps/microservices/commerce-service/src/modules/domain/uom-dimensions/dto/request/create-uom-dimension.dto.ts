import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateUomDimensionDto {
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  @IsCode()
  code: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @IsOptional()
  @Trim()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  isPhysical?: boolean;
}
