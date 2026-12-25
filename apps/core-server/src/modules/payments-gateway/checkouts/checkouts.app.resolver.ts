import { Logger } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { AuthType, Require } from '@vritti/api-sdk/auth';
import { SO_CARTS } from '@vritti/commerce-permissions/carts';
import { AppTypeValues } from '@/db/schema';
import { CheckoutsGatewayService } from '@/modules/commerce-gateway/org-api/checkouts/services/checkouts-gateway.service';
import { RequireFeature, RequirePermission } from '@/rbac/decorators';
import { AppId, OrgId, PartyId, RequestOrigin, SalesOrgId } from '@/security/decorators';
import {
  CheckoutAddressInput,
  CheckoutContactInput,
  CheckoutPaymentInput,
  CheckoutRefInput,
  CheckoutStartInput,
  ConfirmPaymentInput,
  PaymentIntentRefInput,
} from '../intents/graphql/payment-intent.input';
import { Checkout, PaymentIntent } from '../intents/graphql/payment-intent.type';
import { PaymentIntentsGatewayService } from '../intents/services/payment-intents-gateway.service';

// A shopper's checkout of their cart with a sales organization, and the payments that pay for it. Every call runs in
// the sales-organization workspace the storefront sells for
@Resolver()
@Require(AuthType.App, AppTypeValues.GRAPHQL)
@RequireFeature(SO_CARTS.featureCode)
export class CheckoutsAppResolver {
  private readonly logger = new Logger(CheckoutsAppResolver.name);

  constructor(
    private readonly checkouts: CheckoutsGatewayService,
    private readonly payments: PaymentIntentsGatewayService,
  ) {}

  // Freezes the party's cart — every store, or one — into a checkout; its payment is opened by payCheckout
  @Mutation(() => Checkout, { name: 'startCheckout' })
  @RequirePermission(SO_CARTS.checkout.add)
  startCheckout(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @SalesOrgId() salesOrganizationId: string | undefined,
    @Args('input') input: CheckoutStartInput,
  ): Promise<Checkout> {
    this.logger.log('MUTATION startCheckout');
    return this.checkouts.start({ orgId, appId, partyId }, salesOrganizationId, input);
  }

  // Opens a payment for one of the party's open checkouts through the gateway the shopper picked
  @Mutation(() => PaymentIntent, { name: 'payCheckout' })
  @RequirePermission(SO_CARTS.checkout.add)
  payCheckout(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @RequestOrigin() origin: string | undefined,
    @Args('input') input: CheckoutPaymentInput,
  ): Promise<PaymentIntent> {
    this.logger.log('MUTATION payCheckout');
    return this.checkouts.pay({ orgId, appId, partyId, origin }, input);
  }

  // Delivers one of the party's open checkouts to another of their saved addresses
  @Mutation(() => Checkout, { name: 'changeCheckoutAddress' })
  @RequirePermission(SO_CARTS.checkout.edit)
  changeCheckoutAddress(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: CheckoutAddressInput,
  ): Promise<Checkout> {
    this.logger.log('MUTATION changeCheckoutAddress');
    return this.checkouts.changeAddress({ orgId, appId, partyId }, input.checkoutId, input.addressId);
  }

  // Changes who one of the party's open checkouts is for — the contact it holds, for this order only
  @Mutation(() => Checkout, { name: 'changeCheckoutContact' })
  @RequirePermission(SO_CARTS.checkout.edit)
  changeCheckoutContact(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: CheckoutContactInput,
  ): Promise<Checkout> {
    this.logger.log('MUTATION changeCheckoutContact');
    return this.checkouts.changeContact({ orgId, appId, partyId }, input);
  }

  // Completes a checkout's payment from what the gateway's checkout handed back
  @Mutation(() => PaymentIntent, { name: 'confirmCheckoutPayment' })
  @RequirePermission(SO_CARTS.checkout.add)
  confirmCheckoutPayment(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: ConfirmPaymentInput,
  ): Promise<PaymentIntent> {
    this.logger.log('MUTATION confirmCheckoutPayment');
    return this.payments.confirm({ orgId, appId, partyId }, input);
  }

  // Ends one of the party's open checkouts at the shopper's request, with its payments still waiting on them
  @Mutation(() => Checkout, { name: 'cancelCheckout' })
  @RequirePermission(SO_CARTS.checkout.delete)
  cancelCheckout(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: CheckoutRefInput,
  ): Promise<Checkout> {
    this.logger.log('MUTATION cancelCheckout');
    return this.checkouts.cancel({ orgId, appId, partyId }, input.checkoutId);
  }

  // Gives up a checkout's payment that is still waiting on the shopper
  @Mutation(() => PaymentIntent, { name: 'cancelCheckoutPayment' })
  @RequirePermission(SO_CARTS.checkout.delete)
  cancelCheckoutPayment(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: PaymentIntentRefInput,
  ): Promise<PaymentIntent> {
    this.logger.log('MUTATION cancelCheckoutPayment');
    return this.payments.cancel({ orgId, appId, partyId }, input.paymentIntentId);
  }

  // Where a checkout stands — its payment, and the orders it became — for a return page
  @Query(() => Checkout, { name: 'checkout' })
  @RequirePermission(SO_CARTS.checkout.view)
  checkout(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: CheckoutRefInput,
  ): Promise<Checkout> {
    this.logger.log('QUERY checkout');
    return this.checkouts.findById({ orgId, appId, partyId }, input.checkoutId);
  }

  // The party's open, live checkout, or null — for the storefront's "checkout in progress" card
  @Query(() => Checkout, { name: 'activeCheckout', nullable: true })
  @RequirePermission(SO_CARTS.checkout.view)
  activeCheckout(@OrgId() orgId: string, @AppId() appId: string, @PartyId() partyId: string): Promise<Checkout | null> {
    this.logger.log('QUERY activeCheckout');
    return this.checkouts.findActive({ orgId, appId, partyId });
  }

  // Where one of a checkout's payments stands
  @Query(() => PaymentIntent, { name: 'checkoutPayment' })
  @RequirePermission(SO_CARTS.checkout.view)
  checkoutPayment(
    @OrgId() orgId: string,
    @AppId() appId: string,
    @PartyId() partyId: string,
    @Args('input') input: PaymentIntentRefInput,
  ): Promise<PaymentIntent> {
    this.logger.log('QUERY checkoutPayment');
    return this.payments.findById({ orgId, appId, partyId }, input.paymentIntentId);
  }
}
