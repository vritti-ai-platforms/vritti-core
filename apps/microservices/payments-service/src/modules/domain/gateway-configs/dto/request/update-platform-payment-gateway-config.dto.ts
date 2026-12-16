import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsEnum, IsInt, IsObject, IsOptional, IsString, IsUUID, Max, MaxLength, Min, MinLength } from 'class-validator';
import { type PaymentCheckoutMode, PaymentCheckoutModeValues } from '@/db/schema';

export class UpdatePlatformPaymentGatewayConfigDto {
  @IsUUID()
  id: string;

  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @IsCode()
  gatewayCode?: string;

  @IsOptional()
  @IsObject()
  credentials?: Record<string, string>;

  @Trim()
  @IsOptional()
  @IsString()
  webhookSecret?: string | null;

  @Trim({ nullify: false })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  gatewayAccountId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  logoLightUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  logoDarkUrl?: string | null;

  @IsOptional()
  @IsEnum(PaymentCheckoutModeValues)
  checkoutMode?: PaymentCheckoutMode;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  platformFeeBps?: number;
}
