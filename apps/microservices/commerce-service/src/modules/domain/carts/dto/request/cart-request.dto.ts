import { IsCode } from '@vritti/api-sdk/decorators';
import { IsBoolean, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class CartScopeDto {
  @IsUUID('7')
  partyId: string;

  // The channel the shopper buys through; with the request's sales organization it names the cart and its catalog
  @IsUUID('7')
  distributionChannelId: string;
}

export class GetCartDto extends CartScopeDto {
  // Asks for the gateways each delivering site of the cart takes payment through
  @IsOptional()
  @IsBoolean()
  withGateways?: boolean;

  // The storefront asking, when one is; narrows the gateways to those it may use
  @IsOptional()
  @IsUUID('7')
  appId?: string;
}

export class AddCartItemDto extends CartScopeDto {
  // The product, by its code. Which listing offers it is resolved per read, never stored
  @IsCode()
  code: string;

  // Bounded here as well as by the CHECK, so an out-of-range quantity is a readable refusal rather than a constraint
  // violation surfacing as a server error.
  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;
}

export class UpdateCartItemDto extends CartScopeDto {
  @IsCode()
  code: string;

  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;
}

export class RemoveCartItemDto extends CartScopeDto {
  @IsCode()
  code: string;
}

export class SelectCartSiteDto extends CartScopeDto {
  // The store the shopper buys from; left out to let each line ship from its own delivering site
  @IsOptional()
  @IsUUID('7')
  siteId?: string;
}

export class StaffCartItemDto {
  @IsUUID('7')
  cartId: string;

  @IsUUID('7')
  offeringVariantId: string;
}

export class StaffCartItemQuantityDto extends StaffCartItemDto {
  @IsInt()
  @Min(1)
  @Max(99)
  quantity: number;
}
