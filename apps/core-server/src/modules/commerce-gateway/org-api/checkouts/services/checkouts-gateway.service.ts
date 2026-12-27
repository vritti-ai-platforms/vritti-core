import { AppDomainService } from '@domain/app/services/app.service';
import type { AppSiteRow } from '@domain/site/dto/entity/app-site.dto';
import { SiteDomainRepository } from '@domain/site/repositories/site.repository';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { postalCodeOf } from '@/modules/logistics-gateway/postal-code';
import type { CheckoutViewResponseDto } from '@/modules/payments-gateway/intents/dto/response/checkout-response.dto';
import type { PaymentIntentResponseDto } from '@/modules/payments-gateway/intents/dto/response/payment-intent-response.dto';
import type {
  CheckoutContactInput,
  CheckoutPaymentInput,
  CheckoutStartInput,
} from '@/modules/payments-gateway/intents/graphql/payment-intent.input';
import type { Checkout, PaymentIntent } from '@/modules/payments-gateway/intents/graphql/payment-intent.type';
import {
  checkoutCallbackBaseFor,
  namespacedIdempotencyKey,
  type PaymentCallerContext,
  toCheckoutResult,
  toPaymentIntent,
} from '@/modules/payments-gateway/intents/payment-intent-shapes';
import { requireAllowedStorefrontUrls, type StorefrontUrls } from '@/modules/payments-gateway/intents/storefront-urls';
import { notifyUrlBaseFor } from '@/modules/payments-gateway/webhooks/payment-webhook-url';

interface CheckoutSitePayload {
  siteId: string;
  legalEntityId: string;
  // The currency the store's legal entity keeps its books in
  currencyCode: string;
  timezone: string;
  registrationId: string | null;
  name: string;
  pickupPostalCode: string | null;
}

@Injectable()
export class CheckoutsGatewayService {
  private readonly logger = new Logger(CheckoutsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly siteRepository: SiteDomainRepository,
    private readonly appService: AppDomainService,
    private readonly environment: ConfigService,
  ) {}

  // Freezes the party's cart, every store it holds lines at or one, into a checkout with no payment opened yet
  async start(
    caller: PaymentCallerContext,
    salesOrganizationId: string | undefined,
    input: CheckoutStartInput,
  ): Promise<Checkout> {
    const partyId = requireParty(caller, 'Checkout needs the signed-in party whose cart is being paid for.');
    if (!salesOrganizationId) {
      throw new BadRequestException({
        label: 'Sales Organization Required',
        detail: 'A checkout is started for the sales organization the storefront sells for.',
      });
    }
    const sites = await this.findSites(caller.orgId);

    this.logger.log(`org.checkouts.start — party: ${partyId}, store: ${input.siteId ?? 'all'}`);
    const view = await this.nats.send<CheckoutViewResponseDto>('commerce', 'org.checkouts.start', {
      appId: caller.appId,
      partyId,
      salesOrganizationId,
      distributionChannelId: input.channelId,
      ...(input.siteId ? { siteId: input.siteId } : {}),
      ...(input.addressId ? { addressId: input.addressId } : {}),
      sites,
    });
    return toCheckout(view, caller.orgId);
  }

  // Opens a payment for one of the party's open checkouts through the gateway and method the shopper picked
  async pay(caller: PaymentCallerContext, input: CheckoutPaymentInput): Promise<PaymentIntent> {
    const partyId = requireParty(caller, 'A checkout is paid by the signed-in party it belongs to.');
    const urls = await this.requireAllowedUrls(caller, input);
    const sites = await this.findSites(caller.orgId);

    this.logger.log(`org.checkouts.pay — checkout: ${input.checkoutId}, gateway: ${input.gatewayCode}`);
    const intent = await this.nats.send<PaymentIntentResponseDto>('commerce', 'org.checkouts.pay', {
      checkoutId: input.checkoutId,
      partyId,
      appId: caller.appId,
      gatewayCode: input.gatewayCode,
      ...(input.paymentMethod ? { paymentMethod: input.paymentMethod } : {}),
      idempotencyKey: namespacedIdempotencyKey(caller, input.idempotencyKey),
      ...(urls.returnUrl ? { returnUrl: urls.returnUrl } : {}),
      ...(urls.checkoutUrl ? { retryUrl: urls.checkoutUrl } : {}),
      ...notifyUrlBaseFor(caller.origin, this.environment.get<string>('BASE_DOMAIN'), caller.orgId),
      ...checkoutCallbackBaseFor(caller.origin, caller.orgId),
      sites,
    });
    return toPaymentIntent(intent, caller.orgId);
  }

  // Ends one of the party's open checkouts at the shopper's request, with its payments still waiting on them
  async cancel(caller: PaymentCallerContext, checkoutId: string): Promise<Checkout> {
    const partyId = requireParty(caller, 'A checkout is cancelled by the signed-in party it belongs to.');
    const sites = await this.findSites(caller.orgId);

    this.logger.log(`org.checkouts.cancel — checkout: ${checkoutId} (by the shopper)`);
    const view = await this.nats.send<CheckoutViewResponseDto>('commerce', 'org.checkouts.cancel', {
      checkoutId,
      partyId,
      appId: caller.appId,
      sites,
    });
    return toCheckout(view, caller.orgId);
  }

  // Delivers one of the party's open checkouts to another of their saved addresses
  async changeAddress(caller: PaymentCallerContext, checkoutId: string, addressId: string): Promise<Checkout> {
    const partyId = requireParty(caller, 'A checkout is changed by the signed-in party it belongs to.');
    const sites = await this.findSites(caller.orgId);

    this.logger.log(`org.checkouts.changeAddress — checkout: ${checkoutId}`);
    const view = await this.nats.send<CheckoutViewResponseDto>('commerce', 'org.checkouts.changeAddress', {
      checkoutId,
      partyId,
      appId: caller.appId,
      addressId,
      sites,
    });
    return toCheckout(view, caller.orgId);
  }

  // Changes the contact one of the party's open checkouts holds, never the party's profile
  async changeContact(caller: PaymentCallerContext, input: CheckoutContactInput): Promise<Checkout> {
    const partyId = requireParty(caller, 'A checkout is changed by the signed-in party it belongs to.');
    const sites = await this.findSites(caller.orgId);

    this.logger.log(`org.checkouts.changeContact — checkout: ${input.checkoutId}`);
    const view = await this.nats.send<CheckoutViewResponseDto>('commerce', 'org.checkouts.changeContact', {
      checkoutId: input.checkoutId,
      partyId,
      appId: caller.appId,
      name: input.name,
      phone: input.phone,
      ...(input.email ? { email: input.email } : {}),
      sites,
    });
    return toCheckout(view, caller.orgId);
  }

  // Reads where one of the party's checkouts stands, with its payment and the orders it became
  async findById(caller: PaymentCallerContext, checkoutId: string): Promise<Checkout> {
    const partyId = requireParty(caller, 'A checkout belongs to the signed-in party.');
    const sites = await this.findSites(caller.orgId);

    this.logger.log(`org.checkouts.get — checkout: ${checkoutId}`);
    const view = await this.nats.send<CheckoutViewResponseDto>('commerce', 'org.checkouts.get', {
      checkoutId,
      partyId,
      appId: caller.appId,
      sites,
    });
    return toCheckout(view, caller.orgId);
  }

  // Reads the party's open, live checkout, or null when there is none
  async findActive(caller: PaymentCallerContext): Promise<Checkout | null> {
    if (!caller.partyId) return null;
    const sites = await this.findSites(caller.orgId);

    this.logger.log(`org.checkouts.findOpen — party: ${caller.partyId}`);
    const { checkout } = await this.nats.send<{ checkout: CheckoutViewResponseDto | null }>(
      'commerce',
      'org.checkouts.findOpen',
      { partyId: caller.partyId, appId: caller.appId, sites },
    );
    return checkout ? toCheckout(checkout, caller.orgId) : null;
  }

  // Loads the organization's active stores as commerce takes them, each with the postal code its parcels leave from
  private async findSites(orgId: string): Promise<CheckoutSitePayload[]> {
    const sites = await this.siteRepository.findForAppByOrg(orgId);
    return sites.map(toCheckoutSite);
  }

  // Refuses a storefront url whose origin the calling app does not allow, so core's callback is no open redirect
  private async requireAllowedUrls(caller: PaymentCallerContext, input: StorefrontUrls): Promise<StorefrontUrls> {
    if (!input.returnUrl && !input.checkoutUrl) return {};
    const app = await this.appService.findInOrg(caller.appId, caller.orgId);
    return requireAllowedStorefrontUrls(app, caller.appId, input, this.logger);
  }
}

// Returns the signed-in party a checkout is acted on for, refusing a caller without one
function requireParty(caller: PaymentCallerContext, detail: string): string {
  if (!caller.partyId) throw new BadRequestException({ label: 'Sign In Required', detail });
  return caller.partyId;
}

// Shapes one of core's stores for a checkout call
function toCheckoutSite(site: AppSiteRow): CheckoutSitePayload {
  return {
    siteId: site.id,
    legalEntityId: site.legalEntityId,
    currencyCode: site.currencyCode,
    timezone: site.timezone,
    registrationId: site.registrationId,
    name: site.name,
    pickupPostalCode: postalCodeOf(site.address?.postalCode),
  };
}

// Shapes commerce's checkout view for the storefront
function toCheckout(view: CheckoutViewResponseDto, orgId: string): Checkout {
  return toCheckoutResult(
    view.checkout,
    view.paymentIntent ? toPaymentIntent(view.paymentIntent, orgId) : null,
    view.delivery,
  );
}
