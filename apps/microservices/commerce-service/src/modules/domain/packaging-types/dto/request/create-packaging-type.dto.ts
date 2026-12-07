import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsString, Max, MaxLength } from 'class-validator';

const MAX_MEASURE = 999_999_999.999;

export class CreatePackagingTypeDto {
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

  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Up to 3 decimal places' })
  @IsPositive()
  @Max(MAX_MEASURE)
  length: number;

  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Up to 3 decimal places' })
  @IsPositive()
  @Max(MAX_MEASURE)
  width: number;

  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Up to 3 decimal places' })
  @IsPositive()
  @Max(MAX_MEASURE)
  height: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
