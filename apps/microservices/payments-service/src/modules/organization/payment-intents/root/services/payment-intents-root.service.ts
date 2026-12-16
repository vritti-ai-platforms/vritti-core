import {
  PaymentGatewayConfigStatusValues,
  paymentGatewayConfigStatus,
} from '@domain/gateway-configs/payment-gateway-config-status';
import { GatewayConfigsDomainService } from '@domain/gateway-configs/services/gateway-configs.service';
import { GatewayRegistry } from '@domain/gateways/gateway-registry';
import type { NormalizedPayment, NormalizedWebhookEvent } from '@domain/gateways/gateway-transport';
import { PaymentAllocationsDomainRepository } from '@domain/payment-allocations/repositories/payment-allocations.repository';
import type { PaymentEventDto } from '@domain/payment-events/dto/entity/payment-event.dto';
import { PaymentIntentDto } from '@domain/payment-intents/dto/entity/payment-intent.dto';
import { PaymentIntentsDomainRepository } from '@domain/payment-intents/repositories/payment-intents.repository';
import { PaymentIntentsDomainService } from '@domain/payment-intents/services/payment-intents.service';
import type { SwitchedOnPayoutAccount } from '@domain/payout-channel-bank-accounts/repositories/payout-channel-bank-accounts.repository';
import { PayoutChannelBankAccountsDomainService } from '@domain/payout-channel-bank-accounts/services/payout-channel-bank-accounts.service';
import { Injectable, Logger } from '@nestjs/common';
import { PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { BadRequestException, ConflictException } from '@vritti/api-sdk/exceptions';
import {
  type NewPaymentAllocation,
  type PaymentAllocation,
  PaymentEventTypeValues,
  type PaymentGatewayConfig,
  type PaymentIntent,
  PaymentIntentStatusValues,
} from '@/db/schema';
import { PaymentIntentsEventsService } from '../../events/services/payment-intents-events.service';
import type { IntentWithEvents } from '../../intent-with-events';
import type {
  ConfirmPaymentIntentDto,
  CreatePaymentIntentDto,
  SyncPaymentIntentDto,
} from '../dto/request/payment-intent-requests.dto';

// How long a customer has to pay before an untouched intent expires
const INTENT_TTL_MS = 30 * 60 * 1000;

// Razorpay caps an order's receipt at 40 characters; the reference id is the merchant's own handle on the payment
const RECEIPT_MAX_LENGTH = 40;

// States an intent is still waiting on the customer in
const AWAITING_CUSTOMER = [PaymentIntentStatusValues.CREATED, PaymentIntentStatusValues.REQUIRES_ACTION];
// Received: the money reached the merchant, whatever became of a refund since
const PAID = [
  PaymentIntentStatusValues.SUCCEEDED,
  PaymentIntentStatusValues.REFUND_PENDING,
  PaymentIntentStatusValues.REFUNDED,
  PaymentIntentStatusValues.REFUND_FAILED,
];

// States an intent has ended in without being paid; a new checkout needs a new intent
const ENDED_UNPAID = [
  PaymentIntentStatusValues.CANCELED,
  PaymentIntentStatusValues.EXPIRED,
  PaymentIntentStatusValues.FAILED,
];

// The unique constraint a concurrent create with the same idempotency key collides on
const IDEMPOTENCY_KEY_CONSTRAINT = 'uq_payment_intents_org_idempotency_key';
const ONE_ACTIVE_PER_TARGET_CONSTRAINT = 'uq_payment_intents_one_active_per_target';
const ONE_ACTIVE_PER_REFERENCE_CONSTRAINT = 'uq_payment_intents_one_active_per_reference';
const PG_UNIQUE_VIOLATION = '23505';

const MIN_TRANSFER_MINOR = 100n;
const BASIS_POINTS = 10000n;

export type OpenPaymentIntentRequest = Omit<CreatePaymentIntentDto, 'shares'>;

type PlannedAllocation = Omit<NewPaymentAllocation, 'intentId' | 'currency'>;

interface IntentPayout {
  config: PaymentGatewayConfig;
  legalEntityId: string | null;
  siteId: string | null;
  allocations: PlannedAllocation[];
}

// The store's return page with the attempt in its query, spelled as the SDK's checkoutAttemptUrl reads it
function attemptReturnUrl(intent: PaymentIntent): string {
  const url = new URL(intent.returnUrl as string);
  url.searchParams.set('intent', intent.id);
  const orderNumber = intent.metadata?.orderNumber;
  if (orderNumber) url.searchParams.set('order', orderNumber);
  return url.toString();
}

// Owns every change to a payment intent's state up to its being paid: opening it with its gateway order, completing
// it, cancelling and expiring it. Both ways a payment completes — the browser's confirm and the gateway's webhook —
// end in `applyPayment`, which locks the intent row, so whichever arrives first completes it and the other finds it
// already done. Each change writes its event in the same transaction, so an intent never changes state without core
// hearing about it. What happens after it is paid — refunds — is the refunds sub-service's
@Injectable()
export class PaymentIntentsRootService {
  private readonly logger = new Logger(PaymentIntentsRootService.name);

  constructor(
    private readonly database: PrimaryDatabaseService,
    private readonly registry: GatewayRegistry,
    private readonly intents: PaymentIntentsDomainRepository,
    private readonly intentsService: PaymentIntentsDomainService,
    private readonly allocations: PaymentAllocationsDomainRepository,
    private readonly eventsService: PaymentIntentsEventsService,
    private readonly configs: GatewayConfigsDomainService,
    private readonly payoutChannels: PayoutChannelBankAccountsDomainService,
  ) {}

  // Opens an intent paid out by each share's payout account through the gateway picked, with its gateway order
  async create(dto: CreatePaymentIntentDto): Promise<PaymentIntentDto> {
    const { shares, ...request } = dto;
    return this.open(request, await this.planPayouts(dto, shares));
  }

  // Opens an intent on one gateway config with no store shares, so the whole amount stays in its main account
  async createForConfig(request: OpenPaymentIntentRequest, config: PaymentGatewayConfig): Promise<PaymentIntentDto> {
    return this.open(request, { config, legalEntityId: null, siteId: null, allocations: [] });
  }

  // Completes an intent from what the gateway's checkout handed the browser. Nothing the browser says is taken on
  // trust: the signature is checked with the merchant's secret, then the payment is read back from the gateway and
  // must belong to this intent's order for this intent's amount
  async confirm(dto: ConfirmPaymentIntentDto): Promise<IntentWithEvents> {
    const intent = await this.intentsService.require(dto.paymentIntentId);
    if (intent.status === PaymentIntentStatusValues.SUCCEEDED) {
      return { intent: PaymentIntentDto.from(intent), events: [] };
    }
    if (!intent.providerOrderId) {
      throw new BadRequestException({
        label: 'Checkout Not Started',
        detail: 'This payment has no gateway order yet, so there is nothing to confirm.',
      });
    }

    const { orderId, paymentId, signature } = dto.gatewayResponse;
    if (orderId !== intent.providerOrderId) {
      throw mismatch('The gateway response is for a different order than this payment.', 'gatewayResponse.orderId');
    }

    const transport = this.registry.resolve(intent.gatewayCode);
    const { credentials } = await this.configs.getDecryptedCredentials(intent.configId);
    // A gateway that can be read back by order is never trusted on the browser's word: its payment is read from the
    // gateway, and an order with nothing paid yet leaves the intent as it is
    if (transport.fetchOrderPayment) {
      const read = await transport.fetchOrderPayment(credentials, intent.providerOrderId);
      if (!read) return { intent: PaymentIntentDto.from(intent), events: [] };
      assertPaymentMatches(intent, read, 'gatewayResponse.orderId');
      return this.applyPayment(intent.id, read);
    }

    const signed = transport.verifyCheckoutSignature(credentials, {
      providerOrderId: orderId,
      providerPaymentId: paymentId,
      signature,
    });
    if (!signed) {
      throw new BadRequestException({
        label: 'Invalid Payment Signature',
        detail: 'The payment response could not be verified with the gateway credentials.',
        errors: [{ field: 'gatewayResponse.signature', message: 'Signature does not match' }],
      });
    }

    const payment = await transport.fetchPayment(credentials, paymentId);
    assertPaymentMatches(intent, payment, 'gatewayResponse.paymentId');
    return this.applyPayment(intent.id, payment);
  }

  // Asks the gateway whether the intent's order was paid, and applies what it says exactly as its webhook would — so a
  // checkout can learn of a payment before the webhook arrives, and the webhook later changes nothing. An intent with
  // no gateway order yet, already paid, or on a gateway that cannot be asked is answered as it stands
  async sync(dto: SyncPaymentIntentDto): Promise<IntentWithEvents> {
    const intent = await this.intentsService.require(dto.paymentIntentId);
    if (intent.status === PaymentIntentStatusValues.SUCCEEDED || !intent.providerOrderId) {
      return { intent: PaymentIntentDto.from(intent), events: [] };
    }
    const transport = this.registry.resolve(intent.gatewayCode);
    if (!transport.fetchOrderPayment) return { intent: PaymentIntentDto.from(intent), events: [] };

    const { credentials } = await this.configs.getDecryptedCredentials(intent.configId);
    const read = await transport.fetchOrderPayment(credentials, intent.providerOrderId);
    if (!read) return { intent: PaymentIntentDto.from(intent), events: [] };
    assertPaymentMatches(intent, read, 'paymentIntentId');
    this.logger.log(`Synced intent ${intent.id} from ${intent.gatewayCode}: ${read.status}`);
    return this.applyPayment(intent.id, read);
  }

  // Applies a verified gateway webhook's payment to the intent its order belongs to; null when the order is not one
  // this platform opened (a payment taken outside checkout, say), which the caller records as ignored
  async applyWebhookPayment(event: NormalizedWebhookEvent): Promise<IntentWithEvents | null> {
    const payment = event.payment;
    const orderId = event.providerOrderId ?? payment?.providerOrderId;
    if (!payment || !orderId) return null;

    const intent = await this.intents.findByProviderOrderId(orderId);
    if (!intent) return null;

    assertPaymentMatches(intent, { ...payment, providerOrderId: orderId }, 'payment');
    return this.applyPayment(intent.id, payment);
  }

  // Returns one intent
  async get(paymentIntentId: string): Promise<PaymentIntentDto> {
    return PaymentIntentDto.from(await this.intentsService.require(paymentIntentId));
  }

  // The payment intents opened for a target, newest first — a retry or another gateway each adds one
  async listByTarget(targetId: string): Promise<PaymentIntentDto[]> {
    const intents = await this.intents.findByTarget(targetId);
    return intents.map((intent) => PaymentIntentDto.from(intent));
  }

  // The payment intents opened for one thing being paid for, newest first
  async listByReference(referenceType: string, referenceId: string): Promise<PaymentIntentDto[]> {
    const intents = await this.intents.findByReference(referenceType, referenceId);
    return intents.map((intent) => PaymentIntentDto.from(intent));
  }

  // Cancels an intent the customer has not paid yet, with its event; one already cancelled is returned as it is
  async cancel(paymentIntentId: string): Promise<IntentWithEvents> {
    const result = await this.database.runInTransaction(async (): Promise<IntentWithEvents> => {
      const intent = await this.intentsService.lock(paymentIntentId);
      if (intent.status === PaymentIntentStatusValues.CANCELED) {
        return { intent: PaymentIntentDto.from(intent), events: [] };
      }
      if (!AWAITING_CUSTOMER.includes(intent.status as (typeof AWAITING_CUSTOMER)[number])) {
        throw new ConflictException({
          label: 'Payment In Progress',
          detail: `This payment is ${intent.status.toLowerCase()} and can no longer be cancelled.`,
        });
      }
      const updated = await this.intents.update(intent.id, { status: PaymentIntentStatusValues.CANCELED });
      const event = await this.eventsService.record(updated, PaymentEventTypeValues.CANCELED);
      this.logger.log(`Cancelled intent ${intent.id}`);
      return { intent: PaymentIntentDto.from(updated), events: [event] };
    });
    await this.eventsService.publish(result.events);
    return result;
  }

  // Expires the organization's intents still waiting on the customer past their window, each with its event
  async expireStale(limit = 100): Promise<PaymentEventDto[]> {
    const now = new Date();
    const candidates = await this.intents.findExpirable(now, [...AWAITING_CUSTOMER], limit);
    const expired: PaymentEventDto[] = [];

    for (const candidate of candidates) {
      const event = await this.database.runInTransaction(async () => {
        const intent = await this.intents.lockById(candidate.id);
        // Re-read under the lock: a payment may have landed between the scan and here
        if (!intent || !AWAITING_CUSTOMER.includes(intent.status as (typeof AWAITING_CUSTOMER)[number])) return null;
        if (!intent.expiresAt || intent.expiresAt >= now) return null;
        const updated = await this.intents.update(intent.id, { status: PaymentIntentStatusValues.EXPIRED });
        return this.eventsService.record(updated, PaymentEventTypeValues.EXPIRED);
      });
      if (event) expired.push(event);
    }

    if (expired.length > 0) this.logger.log(`Expired ${expired.length} unpaid intent(s)`);
    await this.eventsService.publish(expired);
    return expired;
  }

  // The one place an intent moves on a gateway payment, under a row lock. Captured completes it (late, if it had
  // already expired or been cancelled — the money was taken, so it is recorded rather than lost); authorized marks it
  // processing; failed records why while the intent stays payable by another method — handing a processing intent
  // back to the customer, so it can still be paid or expire. A failure on an intent that already ended changes
  // nothing: nobody is waiting on it, so it raises no event
  private async applyPayment(intentId: string, payment: NormalizedPayment): Promise<IntentWithEvents> {
    const result = await this.database.runInTransaction(async (): Promise<IntentWithEvents> => {
      const intent = await this.intentsService.lock(intentId);
      // Paid is final, refunded or not: a later capture or failure changes nothing. A refund moves the intent
      // through `applyRefund`, from the refund itself — Razorpay marks the payment refunded while the refund is pending
      if (PAID.includes(intent.status as (typeof PAID)[number])) {
        return { intent: PaymentIntentDto.from(intent), events: [] };
      }

      if (payment.status === 'captured') {
        const late =
          intent.status === PaymentIntentStatusValues.EXPIRED || intent.status === PaymentIntentStatusValues.CANCELED;
        const updated = await this.intents.update(intent.id, {
          status: PaymentIntentStatusValues.SUCCEEDED,
          providerPaymentId: payment.providerPaymentId,
          method: payment.method,
          fee: payment.fee,
          tax: payment.tax,
          succeededAt: new Date(),
          failureCode: null,
          failureMessage: null,
        });
        if (late) this.logger.warn(`Intent ${intent.id} was paid after it was ${intent.status.toLowerCase()}`);
        const event = await this.eventsService.record(updated, PaymentEventTypeValues.SUCCEEDED, { late });
        return { intent: PaymentIntentDto.from(updated), events: [event] };
      }

      if (payment.status === 'authorized') {
        if (!AWAITING_CUSTOMER.includes(intent.status as (typeof AWAITING_CUSTOMER)[number])) {
          return { intent: PaymentIntentDto.from(intent), events: [] };
        }
        const updated = await this.intents.update(intent.id, {
          status: PaymentIntentStatusValues.PROCESSING,
          providerPaymentId: payment.providerPaymentId,
          method: payment.method,
        });
        return { intent: PaymentIntentDto.from(updated), events: [] };
      }

      if (payment.status === 'failed') {
        if (
          intent.status === PaymentIntentStatusValues.CANCELED ||
          intent.status === PaymentIntentStatusValues.EXPIRED
        ) {
          return { intent: PaymentIntentDto.from(intent), events: [] };
        }
        // Only the payment that put the intent in processing can take it out again
        const releases =
          intent.status === PaymentIntentStatusValues.PROCESSING &&
          (!intent.providerPaymentId || intent.providerPaymentId === payment.providerPaymentId);
        const updated = await this.intents.update(intent.id, {
          failureCode: payment.errorCode,
          failureMessage: payment.errorDescription,
          ...(releases && { status: PaymentIntentStatusValues.REQUIRES_ACTION, providerPaymentId: null }),
        });
        const event = await this.eventsService.record(updated, PaymentEventTypeValues.PAYMENT_FAILED);
        return { intent: PaymentIntentDto.from(updated), events: [event] };
      }

      return { intent: PaymentIntentDto.from(intent), events: [] };
    });
    await this.eventsService.publish(result.events);
    return result;
  }

  // Opens the intent and its gateway order; idempotent per organization and key, and a failed gateway order resumes
  private async open(request: OpenPaymentIntentRequest, payout: IntentPayout): Promise<PaymentIntentDto> {
    const { config } = payout;
    const transport = this.registry.resolve(config.gatewayCode);
    const amount = BigInt(request.amount);

    let intent = await this.intents.findByIdempotencyKey(request.idempotencyKey);
    if (!intent) {
      try {
        intent = await this.insertIntent(request, payout, amount);
      } catch (error) {
        // Refuse when another payment of the same target or reference is still active: two requests raced
        if (
          isUniqueViolation(error, ONE_ACTIVE_PER_TARGET_CONSTRAINT) ||
          isUniqueViolation(error, ONE_ACTIVE_PER_REFERENCE_CONSTRAINT)
        ) {
          throw new ConflictException({
            label: 'Payment Already Open',
            detail: 'A payment for this is already open. Finish it, or wait a moment and try again.',
          });
        }
        // Carry on with the intent a concurrent create with the same key inserted first
        if (!isIdempotencyKeyConflict(error)) throw error;
        const existing = await this.intents.findByIdempotencyKey(request.idempotencyKey);
        if (!existing) throw error;
        intent = await this.resumeExisting(existing, request, amount);
      }
    } else {
      intent = await this.resumeExisting(intent, request, amount);
    }
    if (intent.providerOrderId) return PaymentIntentDto.from(intent);

    // Save the intent before calling the gateway, so a timeout leaves a row a retry resumes; the split legs travel with the order
    const legs = splitLegs(await this.allocations.findByIntent(intent.id));
    const { credentials } = this.configs.decryptCredentials(config);
    const notifyUrl = request.notifyUrlBase
      ? `${request.notifyUrlBase}/${encodeURIComponent(config.gatewayCode)}/${config.id}`
      : undefined;
    const order = await transport.createOrder(credentials, {
      amount,
      currency: intent.currency,
      receipt: intent.receipt,
      notes: { payment_intent_id: intent.id, reference: `${intent.referenceType}:${intent.referenceId}` },
      paymentIntentId: intent.id,
      ...(intent.returnUrl && { returnUrl: attemptReturnUrl(intent) }),
      ...(notifyUrl && { notifyUrl }),
      ...(request.checkoutCallbackBase && { callbackUrl: `${request.checkoutCallbackBase}/${intent.id}/callback` }),
      mainAccountId: config.gatewayAccountId,
      ...(request.paymentMethod && { method: request.paymentMethod }),
      checkoutMode: config.checkoutMode,
      ...(request.customer && { customer: request.customer }),
      ...(legs.length > 0 && {
        transfers: legs.map((leg) => ({
          providerAccountId: leg.gatewayAccountId,
          amount: leg.amount,
          currency: intent.currency,
          notes: { payment_intent_id: intent.id, payout_account_id: leg.payoutAccountId },
        })),
      }),
    });

    const updated = await this.intents.update(intent.id, {
      providerOrderId: order.providerOrderId,
      launch: { gateway: intent.gatewayCode, ...order.checkout },
      status: PaymentIntentStatusValues.REQUIRES_ACTION,
    });
    this.logger.log(
      `Opened intent ${intent.id} as ${order.providerOrderId} for ${intent.referenceType}:${intent.referenceId}`,
    );
    return PaymentIntentDto.from(updated);
  }

  // Resolves each share's payout account through the gateway picked, which must all sit on one ready gateway config
  private async planPayouts(
    request: OpenPaymentIntentRequest,
    shares: CreatePaymentIntentDto['shares'],
  ): Promise<IntentPayout> {
    const total = shares.reduce((sum, share) => sum + BigInt(share.amount), 0n);
    if (total !== BigInt(request.amount)) {
      throw new BadRequestException({
        label: 'Allocations Do Not Add Up',
        detail: "The stores' shares do not add up to the payment.",
        errors: [{ field: 'shares', message: 'Shares must add up to the amount' }],
      });
    }

    const gatewayCode = request.gatewayCode;
    const payouts: { share: CreatePaymentIntentDto['shares'][number]; payout: SwitchedOnPayoutAccount }[] = [];
    for (const share of shares) {
      const payout = await this.payoutChannels.resolve(
        { legalEntityId: share.legalEntityId, siteId: share.siteId, appId: request.appId, channel: request.type },
        gatewayCode,
      );
      if (!payout) throw paymentsNotSetUp(gatewayCode, shares.length);
      assertGatewayReady(payout);
      payouts.push({ share, payout });
    }

    const configIds = new Set(payouts.map((entry) => entry.payout.paymentGatewayConfigId));
    if (configIds.size > 1) {
      throw new BadRequestException({
        label: 'Stores Pay Separately',
        detail: `The stores in this checkout take ${gatewayCode} through different gateway accounts, so one payment cannot cover them. Check out each store on its own.`,
        errors: [{ field: 'gatewayCode', message: 'Not shared by every store' }],
      });
    }

    const config = await this.configs.requireById(payouts[0].payout.paymentGatewayConfigId);
    const single = shares.length === 1 ? shares[0] : null;
    return {
      config,
      legalEntityId: single?.legalEntityId ?? null,
      siteId: single?.siteId ?? null,
      allocations: payouts.map(({ share, payout }) => allocationFor(payout, share, config.platformFeeBps)),
    };
  }

  // Inserts the intent and every store's share of it in one transaction; the split legs are derived from the shares
  private async insertIntent(
    request: OpenPaymentIntentRequest,
    payout: IntentPayout,
    amount: bigint,
  ): Promise<PaymentIntent> {
    return this.database.runInTransaction(async () => {
      const intent = await this.intents.create({
        legalEntityId: payout.legalEntityId,
        siteId: payout.siteId,
        appId: request.appId ?? null,
        partyId: request.partyId ?? null,
        configId: payout.config.id,
        gatewayCode: payout.config.gatewayCode,
        type: request.type,
        referenceType: request.referenceType,
        referenceId: request.referenceId,
        targetId: request.targetId ?? null,
        description: request.description ?? null,
        idempotencyKey: request.idempotencyKey,
        receipt: request.referenceId.slice(0, RECEIPT_MAX_LENGTH),
        amount,
        currency: request.currency,
        status: PaymentIntentStatusValues.CREATED,
        customer: request.customer ?? null,
        metadata: request.metadata ?? null,
        returnUrl: request.returnUrl ?? null,
        retryUrl: request.retryUrl ?? null,
        expiresAt: request.expiresAt ? new Date(request.expiresAt) : new Date(Date.now() + INTENT_TTL_MS),
      });

      await this.allocations.createMany(
        payout.allocations.map((share) => ({ ...share, intentId: intent.id, currency: request.currency })),
      );
      return intent;
    });
  }

  // Picks up an intent already opened under the request's key — the same payment, and one that can still be paid
  private async resumeExisting(
    intent: PaymentIntent,
    dto: OpenPaymentIntentRequest,
    amount: bigint,
  ): Promise<PaymentIntent> {
    assertSameRequest(intent, dto, amount);
    if (ENDED_UNPAID.includes(intent.status as (typeof ENDED_UNPAID)[number])) {
      throw new ConflictException({
        label: 'Payment Ended',
        detail: 'This payment has ended. Start a new checkout.',
      });
    }
    // The storefront's pages are not part of the payment, so a retry may move them; the latest ones win
    const urls = changedCheckoutUrls(intent, dto);
    if (!urls) return intent;
    this.logger.log(`Updated checkout urls of intent ${intent.id}`);
    return this.intents.update(intent.id, urls);
  }
}

// A key reused for a different payment is a caller bug that would otherwise charge the wrong amount silently
function assertSameRequest(intent: PaymentIntent, dto: OpenPaymentIntentRequest, amount: bigint): void {
  const same =
    intent.amount === amount &&
    intent.currency === dto.currency &&
    intent.referenceType === dto.referenceType &&
    intent.referenceId === dto.referenceId;
  if (!same) {
    throw new ConflictException({
      label: 'Idempotency Key Reused',
      detail: 'This idempotency key was already used for a different payment. Use a new key for a new payment.',
      errors: [{ field: 'idempotencyKey', message: 'Already used for a different payment' }],
    });
  }
}

// The return/checkout urls a retry sends that differ from the stored ones; a url the retry leaves out is kept
function changedCheckoutUrls(
  intent: PaymentIntent,
  dto: OpenPaymentIntentRequest,
): Pick<Partial<PaymentIntent>, 'returnUrl' | 'retryUrl'> | null {
  const changes: Pick<Partial<PaymentIntent>, 'returnUrl' | 'retryUrl'> = {};
  if (dto.returnUrl !== undefined && dto.returnUrl !== intent.returnUrl) changes.returnUrl = dto.returnUrl;
  if (dto.retryUrl !== undefined && dto.retryUrl !== intent.retryUrl) changes.retryUrl = dto.retryUrl;
  return Object.keys(changes).length > 0 ? changes : null;
}

// The gateway's payment must be for this intent's order and exactly this intent's amount; `field` names where the
// payment came from (the browser's gateway response, or a webhook's payment)
function assertPaymentMatches(intent: PaymentIntent, payment: NormalizedPayment, field: string): void {
  if (payment.providerOrderId !== intent.providerOrderId) {
    throw mismatch('The payment belongs to a different order than this intent.', field);
  }
  if (payment.amount !== intent.amount || payment.currency !== intent.currency) {
    throw mismatch('The amount paid does not match the amount of this payment.', field);
  }
}

// Whether an insert failed on the (organization, idempotency key) constraint; the pg error may sit under the
// ORM's wrapper as its cause
function isIdempotencyKeyConflict(error: unknown): boolean {
  return isUniqueViolation(error, IDEMPOTENCY_KEY_CONSTRAINT);
}

// A Postgres unique violation of one constraint or unique index, however deep the driver wrapped it
function isUniqueViolation(error: unknown, constraint: string, depth = 0): boolean {
  if (typeof error !== 'object' || error === null || depth > 5) return false;
  const code: unknown = Reflect.get(error, 'code');
  if (typeof code === 'string') {
    return code === PG_UNIQUE_VIOLATION && Reflect.get(error, 'constraint') === constraint;
  }
  return isUniqueViolation(Reflect.get(error, 'cause'), constraint, depth + 1);
}

function mismatch(detail: string, field: string): BadRequestException {
  return new BadRequestException({
    label: 'Payment Mismatch',
    detail,
    errors: [{ field, message: 'Does not match this payment' }],
  });
}

// Builds the 400 for a gateway not switched on for a share's payouts, worded by how many stores the payment covers
function paymentsNotSetUp(gatewayCode: string, shareCount: number): BadRequestException {
  if (shareCount > 1) {
    return new BadRequestException({
      label: 'Payments Not Set Up',
      detail: `${gatewayCode} is not switched on for every store in this checkout. Pick one of the cart's checkout gateways, or check the stores out on their own.`,
      errors: [{ field: 'gatewayCode', message: 'Not available for every store' }],
    });
  }
  return new BadRequestException({
    label: 'Payments Not Set Up',
    detail: `${gatewayCode} is not switched on for this store's payouts. Pick one of the cart's checkout gateways, or switch it on in Vritti Cloud.`,
    errors: [{ field: 'gatewayCode', message: 'Not available here' }],
  });
}

// Refuses a payment through a gateway config that may not take payments yet, saying what it is still waiting for
function assertGatewayReady(payout: SwitchedOnPayoutAccount): void {
  const status = paymentGatewayConfigStatus(payout.config);
  if (status === PaymentGatewayConfigStatusValues.ACTIVE) return;
  const missing =
    status === PaymentGatewayConfigStatusValues.KEYS_NOT_VERIFIED
      ? 'its API keys have not been verified'
      : 'its webhook has not been verified — no signed webhook has reached it yet';
  throw new BadRequestException({
    label: 'Gateway Not Ready',
    detail: `${payout.config.gatewayCode} cannot take payments yet: ${missing}. Finish connecting it in Vritti Cloud.`,
    errors: [{ field: 'gatewayCode', message: 'Gateway not ready' }],
  });
}

// Works out one store's share: whole in the main account, or less the platform fee when paid to a linked account
function allocationFor(
  payout: SwitchedOnPayoutAccount,
  share: CreatePaymentIntentDto['shares'][number],
  platformFeeBps: number,
): PlannedAllocation {
  const gross = BigInt(share.amount);
  const fee = payout.isMainAccount ? 0n : (gross * BigInt(platformFeeBps)) / BASIS_POINTS;
  const net = gross - fee;
  if (!payout.isMainAccount && net < MIN_TRANSFER_MINOR) {
    throw new BadRequestException({
      label: 'Amount Too Small To Split',
      detail:
        'After the platform fee this payment leaves less than ₹1 to pay out, the least a split transfer can carry.',
      errors: [{ field: 'amount.value', message: 'Too small to split' }],
    });
  }
  return {
    legalEntityId: share.legalEntityId,
    siteId: share.siteId ?? null,
    payoutAccountId: payout.id,
    bankAccountId: payout.bankAccountId,
    gatewayAccountId: payout.gatewayAccountId,
    isMainAccount: payout.isMainAccount,
    grossAmount: gross,
    platformFeeAmount: fee,
    netAmount: net,
  };
}

// One leg per payout account: the linked-account shares of a payment, summed, in the order the shares were written.
// A share kept in the gateway's main account makes no leg
function splitLegs(
  allocations: PaymentAllocation[],
): { payoutAccountId: string; gatewayAccountId: string; amount: bigint }[] {
  const legs = new Map<string, { payoutAccountId: string; gatewayAccountId: string; amount: bigint }>();
  for (const share of allocations) {
    if (share.isMainAccount) continue;
    const merged = legs.get(share.payoutAccountId);
    legs.set(share.payoutAccountId, {
      payoutAccountId: share.payoutAccountId,
      gatewayAccountId: share.gatewayAccountId,
      amount: (merged?.amount ?? 0n) + share.netAmount,
    });
  }
  return [...legs.values()];
}
