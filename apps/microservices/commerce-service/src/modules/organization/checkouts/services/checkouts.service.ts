import type { CheckoutStatusDto } from '@domain/checkouts/dto/entity/checkout.dto';
import type {
  ChangeShopperCheckoutAddressDto,
  ChangeShopperCheckoutContactDto,
  CheckoutSiteDto,
  PayCheckoutDto,
  ShopperCheckoutDto,
  ShopperCheckoutsDto,
  StartShopperCheckoutDto,
} from '@domain/checkouts/dto/request/shopper-checkout-request.dto';
import { CheckoutsDomainService } from '@domain/checkouts/services/checkouts.service';
import { Injectable, Logger } from '@nestjs/common';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import type { NatsHeaders } from '@vritti/platform/tenancy';
import { isEmail } from 'class-validator';
import {
  type IntentWithEvents,
  type PaymentIntentDto,
  type PaymentIntentStatus,
  PaymentIntentStatusValues,
} from '@/common/clients/payments.types';
import { PaymentsClientService } from '@/common/clients/payments-client.service';
import { CheckoutStatusValues } from '@/db/schema';
import { CheckoutDeliveryStatusValues, CheckoutViewDto } from '../dto/entity/checkout-view.dto';
import {
  CheckoutPaymentsService,
  COMMERCE_CHECKOUT_REFERENCE_TYPE,
} from '../payments/services/checkout-payments.service';
import { CheckoutCartService } from './checkout-cart.service';
import { CheckoutDeliveryService, deliveryUnavailable } from './checkout-delivery.service';

type Shopper = Pick<ShopperCheckoutsDto, 'partyId' | 'appId'>;

type EarlierPayments = 'paid' | 'in-progress' | 'clear';

const AWAITING_SHOPPER = new Set<PaymentIntentStatus>([
  PaymentIntentStatusValues.CREATED,
  PaymentIntentStatusValues.REQUIRES_ACTION,
]);

const GATEWAY_CHECK_TIMEOUT_MS = 3000;

const SHOPPER_CANCEL_REASON = 'Cancelled by the shopper.';

@Injectable()
export class CheckoutsService {
  private readonly logger = new Logger(CheckoutsService.name);

  constructor(
    private readonly checkoutsService: CheckoutsDomainService,
    private readonly payments: PaymentsClientService,
    private readonly checkoutPayments: CheckoutPaymentsService,
    private readonly delivery: CheckoutDeliveryService,
    private readonly checkoutCart: CheckoutCartService,
  ) {}

  // Freezes the party's cart into a checkout, once the payments of the one it replaces are checked with their gateway
  async start(dto: StartShopperCheckoutDto, headers: NatsHeaders): Promise<CheckoutViewDto> {
    const { partyId } = dto;
    const { checkout: open } = await this.checkoutsService.findOpen({ partyId });
    const openIntents = open ? await this.checkoutIntents(dto, open.checkoutId, headers) : [];
    if (open) {
      const earlier = await this.checkEarlierPayments(openIntents, headers);
      if (earlier === 'paid') {
        this.logger.log(`checkouts.start — the open checkout ${open.checkoutId} turned out paid; answering it`);
        return this.findView({ ...dto, checkoutId: open.checkoutId }, headers);
      }
      if (earlier === 'in-progress') {
        throw new ConflictException({
          label: 'Payment In Progress',
          detail: 'A payment for your earlier checkout is being confirmed. Wait for it to finish, then try again.',
        });
      }
    }

    if (dto.addressId) await this.delivery.assertCartDeliverable(dto, headers);

    this.logger.log(`checkouts.start — party: ${partyId}, store: ${dto.siteId ?? 'all'}`);
    const cart = await this.checkoutCart.findForCheckout(dto, dto.siteId);
    const checkout = await this.checkoutsService.start(
      {
        appId: dto.appId,
        partyId,
        salesOrganizationId: dto.salesOrganizationId,
        distributionChannelId: dto.distributionChannelId,
        currencyCode: cart.currencyCode,
        ...(open ? { replaceCheckoutId: open.checkoutId } : {}),
        ...(dto.addressId ? { addressId: dto.addressId } : {}),
        sites: dto.sites,
      },
      cart.lines,
    );
    // A different cart replaced the open checkout, so its payments still waiting on the shopper end with it
    if (open && open.checkoutId !== checkout.checkoutId) {
      for (const intent of openIntents) {
        if (AWAITING_SHOPPER.has(intent.status)) await this.cancelIntentQuietly(intent.id, headers);
      }
    }
    // Read back as it stands: the same cart reaches the checkout already open for it, which keeps its own address
    const started = await this.checkoutsService.get(checkout.checkoutId, partyId);
    return CheckoutViewDto.from(
      started,
      null,
      await this.delivery.findForCheckout(started, partyId, dto.sites, headers),
    );
  }

  // Opens a payment for one of the party's open checkouts, after its earlier payments are checked and the waiting ones end
  async pay(dto: PayCheckoutDto, headers: NatsHeaders): Promise<PaymentIntentDto> {
    const checkout = await this.checkoutsService.get(dto.checkoutId, dto.partyId);
    assertPayable(checkout);
    const delivery = await this.delivery.findForCheckout(checkout, dto.partyId, dto.sites, headers);
    if (delivery.deliveryStatus === CheckoutDeliveryStatusValues.NOT_DELIVERABLE) {
      throw deliveryUnavailable(delivery.postalCode);
    }
    await this.replaceEarlierPayments(
      await this.checkoutIntents(dto, dto.checkoutId, headers),
      dto.idempotencyKey,
      headers,
    );
    return this.openIntent(checkout, dto, headers);
  }

  // Ends one of the party's open checkouts at the shopper's request, cancelling its payments still waiting on them
  async cancel(dto: ShopperCheckoutDto, headers: NatsHeaders): Promise<CheckoutViewDto> {
    const { checkoutId } = dto;
    const checkout = await this.checkoutsService.get(checkoutId, dto.partyId);
    if (checkout.status === CheckoutStatusValues.CANCELLED || checkout.status === CheckoutStatusValues.EXPIRED) {
      return this.findView(dto, headers);
    }
    if (checkout.status === CheckoutStatusValues.PAID || checkout.status === CheckoutStatusValues.CONVERTED) {
      throw alreadyPaid();
    }
    const intents = await this.checkoutIntents(dto, checkoutId, headers);
    if (intents.some((intent) => intent.status === PaymentIntentStatusValues.SUCCEEDED)) throw alreadyPaid();
    if (intents.some((intent) => intent.status === PaymentIntentStatusValues.PROCESSING)) {
      throw new ConflictException({
        label: 'Payment In Progress',
        detail: 'A payment for this checkout is being confirmed. Wait for it to finish.',
      });
    }
    for (const intent of intents) {
      if (!AWAITING_SHOPPER.has(intent.status)) continue;
      this.logger.log(`payments.intents.cancel — intent: ${intent.id}`);
      await this.payments.send<IntentWithEvents>('payments.intents.cancel', headers, { paymentIntentId: intent.id });
    }
    this.logger.log(`checkouts.cancel — checkout: ${checkoutId} (by the shopper)`);
    await this.checkoutsService.cancel({ checkoutId, reason: SHOPPER_CANCEL_REASON });
    return this.findView(dto, headers);
  }

  // Delivers one of the party's open checkouts to another of their saved addresses
  async changeAddress(dto: ChangeShopperCheckoutAddressDto, headers: NatsHeaders): Promise<CheckoutViewDto> {
    await this.checkoutsService.changeAddress({
      checkoutId: dto.checkoutId,
      partyId: dto.partyId,
      addressId: dto.addressId,
    });
    return this.findView(dto, headers);
  }

  // Changes who one of the party's open checkouts is for, leaving the party's profile as it is
  async changeContact(dto: ChangeShopperCheckoutContactDto, headers: NatsHeaders): Promise<CheckoutViewDto> {
    await this.checkoutsService.changeContact({
      checkoutId: dto.checkoutId,
      partyId: dto.partyId,
      name: dto.name,
      phone: dto.phone,
      ...(dto.email ? { email: dto.email } : {}),
    });
    return this.findView(dto, headers);
  }

  // Returns where one of the party's checkouts stands, with the payment that paid it or the latest one opened for it
  async findView(dto: ShopperCheckoutDto, headers: NatsHeaders): Promise<CheckoutViewDto> {
    const status = await this.checkoutsService.get(dto.checkoutId, dto.partyId);
    const intents = await this.checkoutIntents(dto, dto.checkoutId, headers);
    const paidBy = status.orders.find((order) => order.paymentIntentId)?.paymentIntentId;
    const intent = (paidBy ? intents.find((candidate) => candidate.id === paidBy) : undefined) ?? intents[0] ?? null;
    return CheckoutViewDto.from(
      status,
      intent,
      await this.delivery.findForCheckout(status, dto.partyId, dto.sites, headers),
    );
  }

  // Returns the party's open, live checkout as the storefront shows it, or null
  async findOpen(dto: ShopperCheckoutsDto, headers: NatsHeaders): Promise<{ checkout: CheckoutViewDto | null }> {
    const { checkout } = await this.checkoutsService.findOpen({ partyId: dto.partyId });
    if (!checkout) return { checkout: null };
    return { checkout: await this.findView({ ...dto, checkoutId: checkout.checkoutId }, headers) };
  }

  // Returns the payments the calling app opened for a checkout, newest first
  private async checkoutIntents(
    shopper: Shopper,
    checkoutId: string,
    headers: NatsHeaders,
  ): Promise<PaymentIntentDto[]> {
    const intents = await this.payments.send<PaymentIntentDto[]>('payments.intents.listByTarget', headers, {
      targetId: checkoutId,
    });
    return intents.filter(
      (intent) => intent.appId === shopper.appId && (!intent.partyId || intent.partyId === shopper.partyId),
    );
  }

  // Returns where a checkout's earlier payments stand, asking the gateway about each one still waiting on the shopper
  private async checkEarlierPayments(intents: PaymentIntentDto[], headers: NatsHeaders): Promise<EarlierPayments> {
    if (intents.some((intent) => intent.status === PaymentIntentStatusValues.SUCCEEDED)) return 'paid';
    if (intents.some((intent) => intent.status === PaymentIntentStatusValues.PROCESSING)) return 'in-progress';
    let state: EarlierPayments = 'clear';
    for (const intent of intents) {
      if (!AWAITING_SHOPPER.has(intent.status)) continue;
      const status = await this.syncQuietly(intent, headers);
      if (status === PaymentIntentStatusValues.SUCCEEDED) return 'paid';
      if (status === PaymentIntentStatusValues.PROCESSING) state = 'in-progress';
    }
    return state;
  }

  // Asks the gateway whether one payment went through and completes its checkout if so, never failing the caller
  private async syncQuietly(intent: PaymentIntentDto, headers: NatsHeaders): Promise<PaymentIntentStatus> {
    try {
      const synced = this.payments.send<IntentWithEvents>('payments.intents.sync', headers, {
        paymentIntentId: intent.id,
      });
      // The request stops waiting after the timeout, so a late refusal must not surface as an unhandled rejection
      synced.catch(() => undefined);
      const result = await Promise.race([
        synced,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), GATEWAY_CHECK_TIMEOUT_MS)),
      ]);
      if (!result) {
        this.logger.warn(`Gateway check for ${intent.id} took over ${GATEWAY_CHECK_TIMEOUT_MS} ms — treated as unpaid`);
        return intent.status;
      }
      for (const event of result.events) await this.checkoutPayments.settleInline(headers.orgId, event);
      return result.intent.status;
    } catch (error: unknown) {
      this.logger.warn(`Gateway check for ${intent.id} failed — treated as unpaid: ${messageOf(error)}`);
      return intent.status;
    }
  }

  // Makes room for a new payment of the checkout: a paid or confirming one refuses it, the waiting ones are cancelled
  private async replaceEarlierPayments(
    earlier: PaymentIntentDto[],
    idempotencyKey: string,
    headers: NatsHeaders,
  ): Promise<void> {
    if (earlier.length === 0) return;
    const state = await this.checkEarlierPayments(earlier, headers);
    if (state === 'paid') {
      throw new ConflictException({
        label: 'Already Paid',
        detail: 'This checkout has been paid. Its orders are being created.',
      });
    }
    if (state === 'in-progress') {
      throw new ConflictException({
        label: 'Payment In Progress',
        detail: 'A payment for this checkout is being confirmed. Wait for it to finish before paying again.',
      });
    }
    // A retry of the same request sends the same key and keeps its own payment, which payments hands back as it is
    for (const previous of earlier) {
      if (previous.idempotencyKey !== idempotencyKey && AWAITING_SHOPPER.has(previous.status)) {
        await this.cancelIntentQuietly(previous.id, headers);
      }
    }
  }

  // Opens a payment for a checkout through the gateway picked, each store's share named for payments to pay out
  private async openIntent(
    checkout: CheckoutStatusDto,
    dto: PayCheckoutDto,
    headers: NatsHeaders,
  ): Promise<PaymentIntentDto> {
    const siteNames = checkout.sites.map((share) => nameOf(dto.sites, share.siteId));
    const customer = checkoutCustomer(checkout.customer);

    this.logger.log(
      `payments.intents.create — checkout:${checkout.checkoutId} app: ${dto.appId} gateway: ${dto.gatewayCode} stores: ${checkout.sites.length}`,
    );
    return this.payments.send<PaymentIntentDto>('payments.intents.create', headers, {
      appId: dto.appId,
      partyId: dto.partyId,
      gatewayCode: dto.gatewayCode,
      type: 'APP',
      amount: checkout.totalMinor,
      currency: checkout.currencyCode,
      referenceType: COMMERCE_CHECKOUT_REFERENCE_TYPE,
      referenceId: checkout.checkoutId,
      targetId: checkout.checkoutId,
      description: `Order at ${siteNames.join(', ')}`.slice(0, 500),
      ...(customer && { customer }),
      ...(dto.paymentMethod && { paymentMethod: dto.paymentMethod }),
      ...(dto.returnUrl ? { returnUrl: dto.returnUrl } : {}),
      ...(dto.retryUrl ? { retryUrl: dto.retryUrl } : {}),
      ...(dto.notifyUrlBase ? { notifyUrlBase: dto.notifyUrlBase } : {}),
      ...(dto.checkoutCallbackBase ? { checkoutCallbackBase: dto.checkoutCallbackBase } : {}),
      // The payment window is the checkout's
      expiresAt: checkout.expiresAt,
      idempotencyKey: dto.idempotencyKey,
      shares: checkout.sites.map((share) => ({
        legalEntityId: share.legalEntityId,
        siteId: share.siteId,
        amount: share.subtotalMinor,
      })),
    });
  }

  // Cancels a payment nobody will pay, never failing the caller
  private async cancelIntentQuietly(paymentIntentId: string, headers: NatsHeaders): Promise<void> {
    try {
      this.logger.log(`payments.intents.cancel — intent: ${paymentIntentId}`);
      await this.payments.send<IntentWithEvents>('payments.intents.cancel', headers, { paymentIntentId });
    } catch (error: unknown) {
      this.logger.warn(`Cancelling replaced intent ${paymentIntentId} failed: ${messageOf(error)}`);
    }
  }
}

// Refuses to open a payment for a checkout that can no longer be paid
function assertPayable(checkout: CheckoutStatusDto): void {
  if (checkout.status === CheckoutStatusValues.PAID || checkout.status === CheckoutStatusValues.CONVERTED) {
    throw new ConflictException({ label: 'Already Paid', detail: 'This checkout has been paid.' });
  }
  if (checkout.status === CheckoutStatusValues.CANCELLED) {
    throw new ConflictException({
      label: 'Checkout Cancelled',
      detail: 'This checkout was cancelled. Check out again from your cart.',
    });
  }
  if (checkout.status === CheckoutStatusValues.EXPIRED || new Date(checkout.expiresAt).getTime() <= Date.now()) {
    throw new ConflictException({
      label: 'Checkout Expired',
      detail: 'This checkout has closed without payment. Check out again from your cart.',
    });
  }
}

// Builds the refusal for cancelling a checkout the money has landed for
function alreadyPaid(): ConflictException {
  return new ConflictException({
    label: 'Already Paid',
    detail: 'This checkout has been paid and cannot be cancelled.',
  });
}

// Returns the name of one of the stores core sent, or a plain word for a store it did not
function nameOf(sites: CheckoutSiteDto[], siteId: string): string {
  return sites.find((site) => site.siteId === siteId)?.name ?? 'store';
}

// Shapes the shopper's contact details as a payment intent takes them, so the gateway's page comes prefilled
function checkoutCustomer(
  customer: CheckoutStatusDto['customer'] | null,
): { name?: string; email?: string; phone?: string } | undefined {
  if (!customer) return undefined;
  const name = customer.name?.trim().slice(0, 200);
  const phone = customer.phone?.trim().slice(0, 20);
  const email = customer.email?.trim();
  const result = {
    ...(name ? { name } : {}),
    ...(phone ? { phone } : {}),
    ...(email && email.length <= 200 && isEmail(email) ? { email } : {}),
  };
  return Object.keys(result).length > 0 ? result : undefined;
}

// Returns an error's message, whatever was thrown
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
