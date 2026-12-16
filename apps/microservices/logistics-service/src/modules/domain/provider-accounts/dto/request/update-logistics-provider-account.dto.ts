import { Trim } from '@vritti/api-sdk/decorators';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  type LogisticsAccountMode,
  LogisticsAccountModeValues,
  type LogisticsPricingBasis,
  LogisticsPricingBasisValues,
} from '@/db/schema';

export class UpdateLogisticsProviderAccountDto {
  @IsUUID()
  id: string;

  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  label?: string;

  @IsOptional()
  @IsEnum(LogisticsAccountModeValues)
  mode?: LogisticsAccountMode;

  @IsOptional()
  @IsObject()
  credentials?: Record<string, string>;

  @Trim()
  @IsOptional()
  @IsString()
  webhookSecret?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  logoLightUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  logoDarkUrl?: string | null;

  @IsOptional()
  @IsEnum(LogisticsPricingBasisValues)
  pricingBasis?: LogisticsPricingBasis;

  @IsOptional()
  @IsInt()
  @IsPositive()
  volumetricDivisor?: number;

  @IsOptional()
  @IsBoolean()
  multiPackageEnabled?: boolean;
}
