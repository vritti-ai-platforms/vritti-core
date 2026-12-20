import { IsInt, IsNotEmpty, IsNumber, IsOptional, IsPositive, IsUUID, Max } from 'class-validator';

const MAX_MEASURE = 999_999_999.999;

export class SealDeliveryPackageDto {
  @IsUUID('7')
  @IsNotEmpty()
  id: string;

  @IsUUID('7')
  @IsNotEmpty()
  packageId: string;

  @IsInt()
  @IsPositive()
  @Max(2_147_483_647)
  weightGrams: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Up to 3 decimal places' })
  @IsPositive()
  @Max(MAX_MEASURE)
  length?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Up to 3 decimal places' })
  @IsPositive()
  @Max(MAX_MEASURE)
  width?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 3 }, { message: 'Up to 3 decimal places' })
  @IsPositive()
  @Max(MAX_MEASURE)
  height?: number;
}
