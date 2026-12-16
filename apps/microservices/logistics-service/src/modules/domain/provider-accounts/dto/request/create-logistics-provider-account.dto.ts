import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  type LogisticsAccountMode,
  LogisticsAccountModeValues,
  type LogisticsPricingBasis,
  LogisticsPricingBasisValues,
} from '@/db/schema';

export class CreateLogisticsProviderAccountDto {
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @IsCode()
  providerCode: string;

  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  label: string;

  @IsEnum(LogisticsAccountModeValues)
  mode: LogisticsAccountMode;

  @IsObject()
  credentials: Record<string, string>;

  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_-]+$/, { message: 'webhookCode may hold letters, digits, hyphens and underscores only' })
  webhookCode: string;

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
