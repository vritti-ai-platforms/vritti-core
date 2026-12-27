import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsCurrencyCode } from '@vritti/api-sdk/money';
import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateExchangeRateTypeDto {
  @IsString()
  @MaxLength(50)
  @IsCode()
  code: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  // One entry for a pair of currencies serves both directions
  @IsBoolean()
  twoWay: boolean;

  // Every rate of the type is entered against this currency and any other pair is worked out through it
  @IsOptional()
  @IsCurrencyCode()
  referenceCurrencyCode?: string | null;
}

// A type's code, and how its rates are read, stay once it has rates; its name can always change
export class UpdateExchangeRateTypeDto {
  @IsUUID('7')
  id: string;

  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsBoolean()
  twoWay: boolean;

  @IsOptional()
  @IsCurrencyCode()
  referenceCurrencyCode?: string | null;
}
