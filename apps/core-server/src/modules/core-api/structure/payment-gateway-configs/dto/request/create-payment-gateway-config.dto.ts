import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsCode, Trim } from '@vritti/api-sdk/decorators';
import { IsEnum, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { type PaymentCheckoutMode, PaymentCheckoutModeValues } from '@/modules/payments-gateway/payment-enums';

export class CreatePaymentGatewayConfigDto {
  @ApiProperty({ description: 'Gateway provider code', example: 'razorpay' })
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  @IsCode()
  gatewayCode: string;

  @ApiProperty({
    description: 'Provider credentials keyed by field name; the required keys depend on gatewayCode',
    example: { key_id: 'rzp_live_AbCdEf123456', key_secret: 'xxxxxxxxxxxxxxxx' },
  })
  @IsObject()
  credentials: Record<string, string>;

  @ApiPropertyOptional({ description: 'Webhook signing secret issued by the provider' })
  @Trim()
  @IsOptional()
  @IsString()
  webhookSecret?: string | null;

  @ApiProperty({ description: "The main account's id at the gateway", example: 'acc_Tpmw33BnyMhFUf' })
  @Trim({ nullify: false })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  gatewayAccountId: string;

  @ApiPropertyOptional({ description: "The catalog gateway's logo for light backgrounds, set by Vritti Cloud" })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  logoLightUrl?: string | null;

  @ApiPropertyOptional({ description: "The catalog gateway's logo for dark backgrounds, set by Vritti Cloud" })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  logoDarkUrl?: string | null;

  @ApiPropertyOptional({
    description:
      "How the gateway's checkout opens for shoppers. MODAL is taken by razorpay, cashfree and easebuzz only; HOSTED when left out",
    enum: Object.values(PaymentCheckoutModeValues),
    example: 'HOSTED',
  })
  @IsOptional()
  @IsEnum(PaymentCheckoutModeValues)
  checkoutMode?: PaymentCheckoutMode;
}
