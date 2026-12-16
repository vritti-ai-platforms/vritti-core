import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
export const LogisticsAccountModeValues = {
  TEST: 'TEST' as const,
  LIVE: 'LIVE' as const,
};
export type LogisticsAccountMode = (typeof LogisticsAccountModeValues)[keyof typeof LogisticsAccountModeValues];

export const LogisticsPricingBasisValues = {
  PER_PACKAGE: 'PER_PACKAGE' as const,
  TOTAL_WEIGHT: 'TOTAL_WEIGHT' as const,
};
export type LogisticsPricingBasis = (typeof LogisticsPricingBasisValues)[keyof typeof LogisticsPricingBasisValues];

export class CreateLogisticsProviderAccountDto {
  @ApiProperty({ description: 'Logistics provider code', example: 'shadowfax' })
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @IsCode()
  providerCode: string;

  @ApiProperty({ description: "The name staff tell the provider's accounts apart by", example: 'Main' })
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  label: string;

  @ApiProperty({
    description: "Whether the account belongs to the provider's test system or its live one",
    enum: Object.values(LogisticsAccountModeValues),
    example: 'LIVE',
  })
  @IsEnum(LogisticsAccountModeValues)
  mode: LogisticsAccountMode;

  @ApiProperty({
    description: 'Provider credentials keyed by field name; the required keys depend on providerCode',
    example: { api_token: 'xxxxxxxxxxxxxxxx' },
  })
  @IsObject()
  credentials: Record<string, string>;

  @ApiProperty({
    description:
      "The last segment of the account's webhook URL. Reuse the code of an account removed earlier to keep the URL the provider already holds. The URL has no other secret",
    example: 'k3v9x2m7q8w4e6r1t5y0',
  })
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_-]+$/, { message: 'webhookCode may hold letters, digits, hyphens and underscores only' })
  webhookCode: string;

  @ApiPropertyOptional({ description: 'Webhook signing secret agreed with the provider' })
  @Trim()
  @IsOptional()
  @IsString()
  webhookSecret?: string | null;

  @ApiPropertyOptional({ description: "The catalog provider's logo for light backgrounds, set by Vritti Cloud" })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  logoLightUrl?: string | null;

  @ApiPropertyOptional({ description: "The catalog provider's logo for dark backgrounds, set by Vritti Cloud" })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  logoDarkUrl?: string | null;

  @ApiPropertyOptional({
    description:
      'How an order of several packages is priced: PER_PACKAGE prices each package on its own weight and size and adds them up, TOTAL_WEIGHT prices them together on their combined weight. PER_PACKAGE when left out',
    enum: Object.values(LogisticsPricingBasisValues),
    example: 'PER_PACKAGE',
  })
  @IsOptional()
  @IsEnum(LogisticsPricingBasisValues)
  pricingBasis?: LogisticsPricingBasis;

  @ApiPropertyOptional({
    description:
      'Length × width × height in cm, divided by this, gives the volumetric weight in kg. 5000 when left out',
    example: 5000,
  })
  @IsOptional()
  @IsInt()
  @IsPositive()
  volumetricDivisor?: number;

  @ApiPropertyOptional({
    description: 'Whether the courier has enabled multi-package shipments on this account. Off when left out',
    example: false,
  })
  @IsOptional()
  @IsBoolean()
  multiPackageEnabled?: boolean;
}
