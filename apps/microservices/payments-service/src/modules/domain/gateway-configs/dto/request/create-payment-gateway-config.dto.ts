import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsEnum, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { type PaymentCheckoutMode, PaymentCheckoutModeValues } from '@/db/schema';

export class CreatePaymentGatewayConfigDto {
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @IsCode()
  gatewayCode: string;

  @IsObject()
  credentials: Record<string, string>;

  @Trim()
  @IsOptional()
  @IsString()
  webhookSecret?: string | null;

  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  gatewayAccountId: string;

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
}
