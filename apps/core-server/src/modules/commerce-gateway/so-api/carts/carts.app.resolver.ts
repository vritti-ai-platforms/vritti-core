import { Logger } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { SO_CARTS } from '@vritti/commerce-permissions/carts';
import { AppTypeValues } from '@/db/schema';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { AppId, OrgId, PartyId } from '@/security/decorators';
import { StorefrontGatewayService } from '../storefront/services/storefront-gateway.service';
import {
  AddCartItemInput,
  CartItemRefInput,
  CartScopeInput,
  SelectCartStoreInput,
  UpdateCartItemInput,
} from './graphql/cart.input';
import { Cart, CartQuantity } from './graphql/cart.type';

// The signed-in shopper's cart with the sales organization the storefront signs its requests for
@Resolver()
@Require(AuthType.App, AppTypeValues.GRAPHQL)
@RequireFeature(SO_CARTS.featureCode)
export class CartsAppResolver {
  private readonly logger = new Logger(CartsAppResolver.name);

  constructor(private readonly service: StorefrontGatewayService) {}

  // Adds a product, opening a cart if this is the shopper's first line
  @Mutation(() => Cart, { name: 'addToCart' })
  @RequirePermission(SO_CARTS.add)
  addToCart(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: AddCartItemInput,
  ): Promise<Cart> {
    this.logger.log('MUTATION addToCart');
    return this.service.addCartItem(orgId, appId, partyId, input) as Promise<Cart>;
  }

  // Sets a line to an exact quantity
  @Mutation(() => Cart, { name: 'updateCartItem' })
  @RequirePermission(SO_CARTS.edit)
  updateCartItem(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: UpdateCartItemInput,
  ): Promise<Cart> {
    this.logger.log('MUTATION updateCartItem');
    return this.service.updateCartItem(orgId, appId, partyId, input) as Promise<Cart>;
  }

  // Sets the store the shopper buys from, or clears it; every line then ships from that store
  @Mutation(() => Cart, { name: 'selectCartStore' })
  @RequirePermission(SO_CARTS.edit)
  selectCartStore(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: SelectCartStoreInput,
  ): Promise<Cart> {
    this.logger.log('MUTATION selectCartStore');
    return this.service.selectCartStore(orgId, appId, partyId, input) as Promise<Cart>;
  }

  // Empties the cart, answering what remains so a caller redraws from one response
  @Mutation(() => Cart, { name: 'clearCart' })
  @RequirePermission(SO_CARTS.delete)
  clearCart(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: CartScopeInput,
  ): Promise<Cart> {
    this.logger.log('MUTATION clearCart');
    return this.service.clearCart(orgId, appId, partyId, input.channelId) as Promise<Cart>;
  }

  // The shopper's cart, or an empty one. Never creates a row
  @Query(() => Cart, { name: 'cart' })
  @RequirePermission(SO_CARTS.view)
  cart(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: CartScopeInput,
  ): Promise<Cart> {
    this.logger.log('QUERY cart');
    return this.service.findCart(orgId, appId, partyId, input.channelId) as Promise<Cart>;
  }

  // How many of each product the shopper holds — a product page draws its stepper from this
  @Query(() => [CartQuantity], { name: 'cartQuantities' })
  @RequirePermission(SO_CARTS.view)
  cartQuantities(@PartyId() partyId: string, @Args('input') input: CartScopeInput): Promise<CartQuantity[]> {
    this.logger.log('QUERY cartQuantities');
    return this.service.findCartQuantities(partyId, input.channelId);
  }

  @Mutation(() => Cart, { name: 'removeFromCart' })
  @RequirePermission(SO_CARTS.delete)
  removeFromCart(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: CartItemRefInput,
  ): Promise<Cart> {
    this.logger.log('MUTATION removeFromCart');
    return this.service.removeCartItem(orgId, appId, partyId, input) as Promise<Cart>;
  }
}
