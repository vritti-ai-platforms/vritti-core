import { type PaymentMethodCode, PaymentMethodValues } from '@domain/gateways/gateway-transport';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { type PaymentChannelType, PaymentChannelTypeValues } from '@/db/schema';

// Money crosses NATS as a string of minor units (paise): JSON has no bigint, and a float would round
const MINOR_UNITS = /^\d{1,15}$/;

// A storefront page: http(s) only, and localhost allowed so a developer's storefront can be the target
const CHECKOUT_URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true, require_tld: false };
// A gateway on the internet posts to it, so only a public https address
const NOTIFY_URL_OPTIONS = { protocols: ['https'], require_protocol: true };

export class PaymentIntentCustomerDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(200)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;
}

export class PaymentIntentShareDto {
  @IsUUID()
  legalEntityId: string;

  @IsOptional()
  @IsUUID()
  siteId?: string;

  @Matches(MINOR_UNITS, { message: 'amount must be a whole number of minor units' })
  amount: string;
}

export class CreatePaymentIntentDto {
  @IsOptional()
  @IsUUID()
  appId?: string;

  @IsOptional()
  @IsUUID()
  partyId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  gatewayCode: string;

  @IsEnum(PaymentChannelTypeValues)
  type: PaymentChannelType;

  @Matches(MINOR_UNITS, { message: 'amount must be a whole number of minor units' })
  amount: string;

  @Matches(/^[A-Z]{3}$/, { message: 'currency must be an ISO 4217 code' })
  currency: string;

  @Matches(/^[a-z0-9][a-z0-9._-]{0,99}$/, {
    message: 'referenceType must be lowercase letters, digits, dots, dashes or underscores',
  })
  referenceType: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  referenceId: string;

  @IsOptional()
  @IsUUID()
  targetId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentIntentCustomerDto)
  customer?: PaymentIntentCustomerDto;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, string>;

  @IsOptional()
  @IsUrl(CHECKOUT_URL_OPTIONS)
  @MaxLength(2048)
  returnUrl?: string;

  @IsOptional()
  @IsUrl(CHECKOUT_URL_OPTIONS)
  @MaxLength(2048)
  retryUrl?: string;

  @IsOptional()
  @IsIn(PaymentMethodValues)
  paymentMethod?: PaymentMethodCode;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  idempotencyKey: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsOptional()
  @IsUrl(CHECKOUT_URL_OPTIONS)
  @MaxLength(1024)
  checkoutCallbackBase?: string;

  @IsOptional()
  @IsUrl(NOTIFY_URL_OPTIONS)
  @MaxLength(200)
  notifyUrlBase?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => PaymentIntentShareDto)
  shares: PaymentIntentShareDto[];
}

// What the gateway's checkout hands back to the browser after a payment
export class GatewayResponseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  orderId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  paymentId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  signature: string;
}

export class ConfirmPaymentIntentDto {
  @IsUUID()
  paymentIntentId: string;

  @ValidateNested()
  @Type(() => GatewayResponseDto)
  gatewayResponse: GatewayResponseDto;
}

// Asks the gateway whether an intent's order was paid and applies what it says, as a webhook would
export class SyncPaymentIntentDto {
  @IsUUID()
  paymentIntentId: string;
}

export class PaymentIntentRefDto {
  @IsUUID()
  paymentIntentId: string;
}

// The payment intents opened for one target — a checkout, a point-of-sale sale
export class TargetIntentsDto {
  @IsUUID()
  targetId: string;
}

// The intents opened for one thing being paid for, whatever it is — a checkout, an order, a booking
export class ReferenceIntentsDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  referenceType: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  referenceId: string;
}
