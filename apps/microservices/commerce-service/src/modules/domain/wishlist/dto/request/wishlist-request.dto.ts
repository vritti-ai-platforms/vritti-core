import { IsCode } from '@vritti/api-sdk/decorators';
import { IsUUID } from 'class-validator';

export class WishlistScopeDto {
  @IsUUID('7')
  appId: string;

  @IsUUID('7')
  partyId: string;

  // The channel the storefront sells through, which names the catalog each row is priced from
  @IsUUID('7')
  distributionChannelId: string;
}

export class AddWishlistItemDto extends WishlistScopeDto {
  // The product, by its code. Which catalog offers it is resolved per read, never stored
  @IsCode()
  code: string;
}

export class RemoveWishlistItemDto extends WishlistScopeDto {
  @IsCode()
  code: string;
}
