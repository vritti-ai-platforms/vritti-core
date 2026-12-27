import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { CheckoutSiteScopeDto } from './checkout-request.dto';

const STOREFRONT_URL_OPTIONS = { protocols: ['http', 'https'], require_protocol: true, require_tld: false };
const NOTIFY_URL_OPTIONS = { protocols: ['https'], require_protocol: true };

export const CHECKOUT_PAYMENT_METHODS = ['upi', 'card', 'netbanking', 'wallet'] as const;
export type CheckoutPaymentMethod = (typeof CHECKOUT_PAYMENT_METHODS)[number];

export class CheckoutSiteDto extends CheckoutSiteScopeDto {
  @IsString()
  @MaxLength(255)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  pickupPostalCode: string | null;

  // The currency the store's legal entity keeps its books in
  @IsString()
  @Length(3, 3)
  currencyCode: string;

  // The tax registration of its legal entity the store sells under; null while the legal entity holds none
  @IsOptional()
  @IsUUID('7')
  registrationId: string | null;
}

export class ShopperCheckoutsDto {
  @IsUUID()
  partyId: string;

  @IsUUID()
  appId: string;

  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => CheckoutSiteDto)
  sites: CheckoutSiteDto[];
}

export class StartShopperCheckoutDto extends ShopperCheckoutsDto {
  // The sales organization and channel the storefront sells through; they name the cart being checked out
  @IsUUID('7')
  salesOrganizationId: string;

  @IsUUID('7')
  distributionChannelId: string;

  // The one store to check out, when the shopper pays for a single store's lines
  @IsOptional()
  @IsUUID()
  siteId?: string;

  @IsOptional()
  @IsUUID()
  addressId?: string;
}

export class ShopperCheckoutDto extends ShopperCheckoutsDto {
  @IsUUID()
  checkoutId: string;
}

export class PayCheckoutDto extends ShopperCheckoutDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  gatewayCode: string;

  @IsOptional()
  @IsIn(CHECKOUT_PAYMENT_METHODS)
  paymentMethod?: CheckoutPaymentMethod;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  idempotencyKey: string;

  @IsOptional()
  @IsUrl(STOREFRONT_URL_OPTIONS)
  @MaxLength(2048)
  returnUrl?: string;

  @IsOptional()
  @IsUrl(STOREFRONT_URL_OPTIONS)
  @MaxLength(2048)
  retryUrl?: string;

  @IsOptional()
  @IsUrl(NOTIFY_URL_OPTIONS)
  @MaxLength(200)
  notifyUrlBase?: string;

  @IsOptional()
  @IsUrl(STOREFRONT_URL_OPTIONS)
  @MaxLength(1024)
  checkoutCallbackBase?: string;
}

export class ChangeShopperCheckoutAddressDto extends ShopperCheckoutDto {
  @IsUUID()
  addressId: string;
}

export class ChangeShopperCheckoutContactDto extends ShopperCheckoutDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsString()
  @Matches(/^\+[1-9]\d{6,14}$/, { message: 'phone must be an international number such as +919876543210' })
  @MaxLength(20)
  phone: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(200)
  email?: string;
}
