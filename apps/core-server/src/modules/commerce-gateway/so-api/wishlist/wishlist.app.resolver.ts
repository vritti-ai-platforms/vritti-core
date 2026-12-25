import { Logger } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { SO_CARTS } from '@vritti/commerce-permissions/carts';
import { AppTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { AppId, PartyId } from '@/security/decorators';
import { PeopleGatewayService } from '../../org-api/people/services/people-gateway.service';
import { WishlistQueryInput, WishlistRefInput } from './graphql/wishlist.input';
import { WishlistAddResult, WishlistItem } from './graphql/wishlist.type';

// What a shopper saved to come back to, priced from the catalog of the channel the storefront sells through. Every
// call runs in the sales-organization workspace. Both mutations answer with the whole list rather than the row they
// touched, because the caller redraws every saved mark at once
@Resolver()
@Require(AuthType.App, AppTypeValues.GRAPHQL)
@RequireFeature(SO_CARTS.featureCode)
export class WishlistAppResolver {
  private readonly logger = new Logger(WishlistAppResolver.name);

  constructor(private readonly people: PeopleGatewayService) {}

  @Query(() => [WishlistItem], { name: 'wishlist' })
  @RequirePermission(SO_CARTS.wishlist.view)
  wishlist(
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: WishlistQueryInput,
  ): Promise<WishlistItem[]> {
    this.logger.log('QUERY wishlist');
    return this.people.listShopperWishlist(appId, partyId, input.channelId) as Promise<WishlistItem[]>;
  }

  // Which products the party has saved — a product page draws its Saved state from this
  @Query(() => [String], { name: 'wishlistCodes' })
  @RequirePermission(SO_CARTS.wishlist.view)
  wishlistCodes(@AppId() appId: string, @PartyId() partyId: string): Promise<string[]> {
    this.logger.log('QUERY wishlistCodes');
    return this.people.listShopperWishlistCodes(appId, partyId);
  }

  // Saving something already saved is the same row, not an error
  @Mutation(() => WishlistAddResult, { name: 'addToWishlist' })
  @RequirePermission(SO_CARTS.wishlist.add)
  addToWishlist(
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: WishlistRefInput,
  ): Promise<WishlistAddResult> {
    this.logger.log('MUTATION addToWishlist');
    return this.people.addToShopperWishlist({
      appId,
      partyId,
      code: input.code,
      distributionChannelId: input.channelId,
    });
  }

  // Unmarking something that was never marked leaves the list in the state asked for
  @Mutation(() => [WishlistItem], { name: 'removeFromWishlist' })
  @RequirePermission(SO_CARTS.wishlist.delete)
  removeFromWishlist(
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: WishlistRefInput,
  ): Promise<WishlistItem[]> {
    this.logger.log('MUTATION removeFromWishlist');
    return this.people.removeFromShopperWishlist({
      appId,
      partyId,
      code: input.code,
      distributionChannelId: input.channelId,
    }) as Promise<WishlistItem[]>;
  }
}
