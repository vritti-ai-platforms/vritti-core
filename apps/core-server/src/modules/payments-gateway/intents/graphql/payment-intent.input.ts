import { Field, ID, InputType, registerEnumType } from '@nestjs/graphql';
import { IsCode } from '@vritti/api-sdk/decorators';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export enum PaymentChannel {
  APP = 'APP',
  POS = 'POS',
  B2B = 'B2B',
}

registerEnumType(PaymentChannel, { name: 'PaymentChannel' });

// A storefront page the hosted checkout redirects to; its origin is checked against the app's allowed origins
const STOREFRONT_URL = { protocols: ['http', 'https'], require_protocol: true, require_tld: false };
const RETURN_URL_DESCRIPTION =
  "Where the hosted checkout sends the shopper once paid. Its origin must be one of the app's allowed origins.";
const CHECKOUT_URL_DESCRIPTION =
  "Where the hosted checkout sends the shopper back to after a failed or cancelled payment. Its origin must be one of the app's allowed origins.";
const GATEWAY_CODE_DESCRIPTION = 'The gateway the shopper picked, e.g. razorpay; one of cart.checkout.gateways.';

@InputType()
export class MoneyInput {
  @Field(() => String)
  @Matches(/^[A-Z]{3}$/, { message: 'currency must be an ISO 4217 code' })
  currency: string;

  // Major units, e.g. "499.00"
  @Field(() => String)
  @Matches(/^\d{1,13}(\.\d{1,4})?$/, { message: 'value must be a positive decimal amount' })
  value: string;
}

@InputType()
export class PaymentReferenceInput {
  // What the payment is for, namespaced by the caller, e.g. booking or subscription.invoice
  @Field(() => String)
  @Matches(/^[a-z0-9][a-z0-9._-]{0,99}$/, {
    message: 'type must be lowercase letters, digits, dots, dashes or underscores',
  })
  type: string;

  @Field(() => String)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  id: string;
}

@InputType()
export class PaymentCustomerInput {
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsEmail()
  @MaxLength(200)
  email?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;
}

@InputType()
export class KeyValueInput {
  @Field(() => String)
  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  key: string;

  @Field(() => String)
  @IsString()
  @MaxLength(500)
  value: string;
}

// A payment for anything the app sells
@InputType()
export class CreatePaymentIntentInput {
  @Field(() => MoneyInput)
  @ValidateNested()
  @Type(() => MoneyInput)
  amount: MoneyInput;

  @Field(() => PaymentReferenceInput)
  @ValidateNested()
  @Type(() => PaymentReferenceInput)
  reference: PaymentReferenceInput;

  @Field(() => String, {
    nullable: true,
    description: "The method the shopper chose, e.g. upi, card, netbanking, wallet; the gateway's page opens on it.",
  })
  @IsOptional()
  @Matches(/^[a-z_]{2,30}$/, { message: 'paymentMethod must be a method code such as upi or card' })
  paymentMethod?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @Field(() => PaymentCustomerInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => PaymentCustomerInput)
  customer?: PaymentCustomerInput;

  // The caller's key for this payment; repeating it returns the same intent instead of charging twice
  @Field(() => String)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  idempotencyKey: string;

  @Field(() => [KeyValueInput], { nullable: true })
  @IsOptional()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => KeyValueInput)
  metadata?: KeyValueInput[];

  @Field(() => PaymentChannel, { nullable: true, defaultValue: PaymentChannel.APP })
  @IsOptional()
  @IsEnum(PaymentChannel)
  channel?: PaymentChannel;

  // The gateway the shopper picked on the payment page, by its code; which account it charges through is resolved
  // from the store's payouts
  @Field(() => String, { description: GATEWAY_CODE_DESCRIPTION })
  @IsCode()
  gatewayCode: string;

  @Field(() => String, { nullable: true, description: RETURN_URL_DESCRIPTION })
  @IsOptional()
  @IsUrl(STOREFRONT_URL, { message: 'returnUrl must be an http(s) URL' })
  @MaxLength(2048)
  returnUrl?: string;

  @Field(() => String, { nullable: true, description: CHECKOUT_URL_DESCRIPTION })
  @IsOptional()
  @IsUrl(STOREFRONT_URL, { message: 'checkoutUrl must be an http(s) URL' })
  @MaxLength(2048)
  checkoutUrl?: string;
}

// A payment for a checkout: the amount, the reference and the stores come from the checkout
@InputType()
export class CheckoutPaymentInput {
  @Field(() => ID, {
    description:
      'The checkout to pay (from startCheckout). Pressing Pay again opens a new payment and cancels the previous one still waiting.',
  })
  @IsUUID()
  checkoutId: string;

  @Field(() => String, { description: GATEWAY_CODE_DESCRIPTION })
  @IsCode()
  gatewayCode: string;

  @Field(() => String, {
    nullable: true,
    description: "The method the shopper chose, e.g. upi, card, netbanking, wallet; the gateway's page opens on it.",
  })
  @IsOptional()
  @Matches(/^[a-z_]{2,30}$/, { message: 'paymentMethod must be a method code such as upi or card' })
  paymentMethod?: string;

  // The caller's key for this payment; repeating it returns the same intent instead of charging twice
  @Field(() => String)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  idempotencyKey: string;

  @Field(() => String, { nullable: true, description: RETURN_URL_DESCRIPTION })
  @IsOptional()
  @IsUrl(STOREFRONT_URL, { message: 'returnUrl must be an http(s) URL' })
  @MaxLength(2048)
  returnUrl?: string;

  @Field(() => String, { nullable: true, description: CHECKOUT_URL_DESCRIPTION })
  @IsOptional()
  @IsUrl(STOREFRONT_URL, { message: 'checkoutUrl must be an http(s) URL' })
  @MaxLength(2048)
  checkoutUrl?: string;
}

@InputType()
export class GatewayResponseInput {
  @Field(() => String)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  orderId: string;

  @Field(() => String)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  paymentId: string;

  @Field(() => String)
  @IsString()
  @IsNotEmpty()
  @MaxLength(256)
  signature: string;
}

@InputType()
export class ConfirmPaymentInput {
  @Field(() => ID)
  @IsUUID()
  paymentIntentId: string;

  @Field(() => GatewayResponseInput)
  @ValidateNested()
  @Type(() => GatewayResponseInput)
  gatewayResponse: GatewayResponseInput;
}

@InputType()
export class PaymentIntentRefInput {
  @Field(() => ID)
  @IsUUID()
  paymentIntentId: string;
}

// Freezes the party's cart — every store, or one — into a checkout. No payment is opened: that is createPaymentIntent
// with the checkout's id, when the shopper presses Pay
@InputType()
export class CheckoutStartInput {
  @Field(() => ID, {
    description:
      'The channel the storefront sells through; with the sales organization it names the cart being paid for.',
  })
  @IsUUID('7')
  channelId: string;

  @Field(() => ID, {
    nullable: true,
    description: 'One store to check out on its own; left out, every store the cart holds lines at.',
  })
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  @IsUUID()
  addressId?: string;

  @Field(() => String, {
    nullable: true,
    deprecationReason: 'Ignored: the checkout is keyed by the cart itself, so the same cart opens the same checkout.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  idempotencyKey?: string;
}

// Changes who the checkout's orders are for — the contact the checkout holds, not the party's profile
@InputType()
export class CheckoutContactInput {
  @Field(() => ID)
  @IsUUID()
  checkoutId: string;

  @Field(() => String, { description: 'The name the orders are for.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name: string;

  @Field(() => String, { description: 'In international form, e.g. +919876543210.' })
  @IsString()
  @Matches(/^\+[1-9]\d{6,14}$/, { message: 'phone must be an international number such as +919876543210' })
  @MaxLength(20)
  phone: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsEmail()
  @MaxLength(200)
  email?: string;
}

@InputType()
export class CheckoutRefInput {
  @Field(() => ID)
  @IsUUID()
  checkoutId: string;
}

// Delivers an open checkout to another of the party's saved addresses
@InputType()
export class CheckoutAddressInput {
  @Field(() => ID)
  @IsUUID()
  checkoutId: string;

  @Field(() => ID, { description: 'One of the party’s saved addresses.' })
  @IsUUID()
  addressId: string;
}
