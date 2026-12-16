import { AppDomainService } from '@domain/app/services/app.service';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { type CurrencyCode, majorToMinor } from '@vritti/api-sdk/money';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { SiteContextResolverService } from '@/site-context/site-context-resolver.service';
import type { PaymentChannelType } from '../../payment-enums';
import { notifyUrlBaseFor } from '../../webhooks/payment-webhook-url';
import type { PaymentEventResponseDto } from '../dto/response/payment-event-response.dto';
import type { PaymentIntentResponseDto, PaymentIntentStatusValue } from '../dto/response/payment-intent-response.dto';
import type {
  ConfirmPaymentInput,
  CreatePaymentIntentInput,
  KeyValueInput,
  PaymentCustomerInput,
} from '../graphql/payment-intent.input';
import { PaymentChannel } from '../graphql/payment-intent.input';
import type { PaymentIntent } from '../graphql/payment-intent.type';
import {
  checkoutCallbackBaseFor,
  namespacedIdempotencyKey,
  type PaymentCallerContext,
  toPaymentIntent,
} from '../payment-intent-shapes';
import { requireAllowedStorefrontUrls, type StorefrontUrls } from '../storefront-urls';

interface IntentRequest {
  amountMinor: bigint;
  currency: string;
  reference: { type: string; id: string };
  description?: string;
  customer?: PaymentCustomerInput;
  metadata?: Record<string, string>;
  idempotencyKey: string;
  channel: PaymentChannelType;
  gatewayCode: string;
  paymentMethod?: string;
  urls: StorefrontUrls;
}

interface ResolvedScope {
  legalEntityId: string;
  siteId?: string;
  currencyCode?: string;
}

interface IntentWithEvents {
  intent: PaymentIntentResponseDto;
  events: PaymentEventResponseDto[];
}

const RESERVED_REFERENCE_PREFIX = 'commerce.';
const AWAITING_SHOPPER = new Set(['CREATED', 'REQUIRES_ACTION']);
const GATEWAY_CHECK_TIMEOUT_MS = 3000;

@Injectable()
export class PaymentIntentsGatewayService {
  private readonly logger = new Logger(PaymentIntentsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly siteContextResolver: SiteContextResolverService,
    private readonly appService: AppDomainService,
    private readonly environment: ConfigService,
  ) {}

  // Opens an intent for anything the app sells, scoped to the caller's legal entity, site, app and channel
  async create(caller: PaymentCallerContext, input: CreatePaymentIntentInput): Promise<PaymentIntent> {
    const { amount, reference } = input;
    if (!amount || !reference) {
      throw new BadRequestException({
        label: 'Amount Required',
        detail: 'A payment needs an amount and a reference, or the checkout it pays.',
        errors: [
          ...(amount ? [] : [{ field: 'amount', message: 'Required without checkoutId' }]),
          ...(reference ? [] : [{ field: 'reference', message: 'Required without checkoutId' }]),
        ],
      });
    }
    // Reference types under commerce. are settled by commerce itself, so an app may not open one directly
    if (reference.type.startsWith(RESERVED_REFERENCE_PREFIX)) {
      throw new BadRequestException({
        label: 'Reserved Reference Type',
        detail: `Reference types starting with "${RESERVED_REFERENCE_PREFIX}" are reserved. Use your own namespace.`,
        errors: [{ field: 'reference.type', message: 'Reserved reference type' }],
      });
    }
    const amountMinor = toMinor(amount.value, amount.currency);
    const urls = await this.requireAllowedUrls(caller, input);
    // One active payment per thing paid for: paying again for the same reference replaces the payment still waiting
    await this.replaceEarlierPayments(
      caller,
      await this.referenceIntents(caller, reference.type, reference.id),
      input.idempotencyKey,
    );
    const intent = await this.openIntent(caller, await this.resolveScope(caller), {
      amountMinor,
      currency: amount.currency,
      reference,
      description: input.description,
      customer: input.customer,
      metadata: toMetadata(input.metadata),
      idempotencyKey: input.idempotencyKey,
      channel: input.channel ?? PaymentChannel.APP,
      gatewayCode: input.gatewayCode,
      paymentMethod: input.paymentMethod,
      urls,
    });
    return toPaymentIntent(intent, caller.orgId);
  }

  // Completes one of the app's intents from what the gateway's checkout handed back
  async confirm(caller: PaymentCallerContext, input: ConfirmPaymentInput): Promise<PaymentIntent> {
    const existing = await this.findOwned(caller, input.paymentIntentId, false);

    this.logger.log(`payments.intents.confirm — intent: ${existing.id}`);
    const { intent } = await this.nats.send<IntentWithEvents>('payments', 'payments.intents.confirm', {
      paymentIntentId: existing.id,
      gatewayResponse: input.gatewayResponse,
    });
    return toPaymentIntent(intent, caller.orgId);
  }

  // Cancels one of the app's intents
  async cancel(caller: PaymentCallerContext, paymentIntentId: string): Promise<PaymentIntent> {
    const existing = await this.findOwned(caller, paymentIntentId, true);
    this.logger.log(`payments.intents.cancel — intent: ${existing.id}`);
    const { intent } = await this.nats.send<IntentWithEvents>('payments', 'payments.intents.cancel', {
      paymentIntentId: existing.id,
    });
    return toPaymentIntent(intent, caller.orgId);
  }

  // Reads one of the app's intents
  async findById(caller: PaymentCallerContext, paymentIntentId: string): Promise<PaymentIntent> {
    return toPaymentIntent(await this.findOwned(caller, paymentIntentId, true), caller.orgId);
  }

  // Asks payments-service for the intent, naming the share it pays out and where the gateway reports back
  private async openIntent(
    caller: PaymentCallerContext,
    scope: ResolvedScope,
    request: IntentRequest,
  ): Promise<PaymentIntentResponseDto> {
    if (request.amountMinor <= 0n) {
      throw new BadRequestException({
        label: 'Invalid Amount',
        detail: 'A payment must be for more than zero.',
        errors: [{ field: 'amount.value', message: 'Must be greater than zero' }],
      });
    }
    const amount = request.amountMinor.toString();

    this.logger.log(
      `payments.intents.create — ${request.reference.type}:${request.reference.id} app: ${caller.appId} gateway: ${request.gatewayCode}`,
    );
    return this.nats.send<PaymentIntentResponseDto>('payments', 'payments.intents.create', {
      appId: caller.appId,
      ...(caller.partyId ? { partyId: caller.partyId } : {}),
      gatewayCode: request.gatewayCode,
      type: request.channel,
      amount,
      currency: request.currency,
      referenceType: request.reference.type,
      referenceId: request.reference.id,
      ...(request.description ? { description: request.description } : {}),
      ...(request.customer ? { customer: request.customer } : {}),
      ...(request.metadata ? { metadata: request.metadata } : {}),
      ...(request.urls.returnUrl ? { returnUrl: request.urls.returnUrl } : {}),
      ...(request.urls.checkoutUrl ? { retryUrl: request.urls.checkoutUrl } : {}),
      ...(request.paymentMethod ? { paymentMethod: request.paymentMethod } : {}),
      idempotencyKey: namespacedIdempotencyKey(caller, request.idempotencyKey),
      ...checkoutCallbackBaseFor(caller.origin, caller.orgId),
      ...notifyUrlBaseFor(caller.origin, this.environment.get<string>('BASE_DOMAIN'), caller.orgId),
      shares: [{ legalEntityId: scope.legalEntityId, ...(scope.siteId ? { siteId: scope.siteId } : {}), amount }],
    });
  }

  // Makes room for a new payment of the same reference, refusing when an earlier one is paid or being confirmed
  private async replaceEarlierPayments(
    caller: PaymentCallerContext,
    earlier: PaymentIntentResponseDto[],
    idempotencyKey: string,
  ): Promise<void> {
    if (earlier.length === 0) return;
    const state = await this.checkEarlierPayments(earlier);
    if (state === 'paid') {
      throw new ConflictException({ label: 'Already Paid', detail: 'This has been paid.' });
    }
    if (state === 'in-progress') {
      throw new ConflictException({
        label: 'Payment In Progress',
        detail: 'A payment for this is being confirmed. Wait for it to finish before paying again.',
      });
    }
    // A retry of the same request keeps its own payment, which payments-service hands back as it is
    const ownKey = namespacedIdempotencyKey(caller, idempotencyKey);
    for (const previous of earlier) {
      if (previous.idempotencyKey !== ownKey && AWAITING_SHOPPER.has(previous.status)) {
        await this.cancelIntentQuietly(caller, previous.id);
      }
    }
  }

  // Reports where the earlier payments stand, asking the gateway about each one still waiting on the shopper
  private async checkEarlierPayments(intents: PaymentIntentResponseDto[]): Promise<'paid' | 'in-progress' | 'clear'> {
    if (intents.some((intent) => intent.status === 'SUCCEEDED')) return 'paid';
    if (intents.some((intent) => intent.status === 'PROCESSING')) return 'in-progress';
    let state: 'paid' | 'in-progress' | 'clear' = 'clear';
    for (const intent of intents) {
      if (!AWAITING_SHOPPER.has(intent.status)) continue;
      const status = await this.syncQuietly(intent);
      if (status === 'SUCCEEDED') return 'paid';
      if (status === 'PROCESSING') state = 'in-progress';
    }
    return state;
  }

  // Asks the gateway whether one payment went through, answering its status as it stood when the gateway is slow
  private async syncQuietly(intent: PaymentIntentResponseDto): Promise<PaymentIntentStatusValue> {
    try {
      const synced = this.nats.send<IntentWithEvents>('payments', 'payments.intents.sync', {
        paymentIntentId: intent.id,
      });
      const result = await Promise.race([
        synced,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), GATEWAY_CHECK_TIMEOUT_MS)),
      ]);
      if (!result) {
        this.logger.warn(`Gateway check for ${intent.id} took over ${GATEWAY_CHECK_TIMEOUT_MS} ms — treated as unpaid`);
        return intent.status;
      }
      return result.intent.status;
    } catch (error: unknown) {
      this.logger.warn(
        `Gateway check for ${intent.id} failed — treated as unpaid: ${error instanceof Error ? error.message : String(error)}`,
      );
      return intent.status;
    }
  }

  // Cancels a payment nobody will pay, never failing the caller
  private async cancelIntentQuietly(caller: PaymentCallerContext, paymentIntentId: string): Promise<void> {
    try {
      await this.cancel(caller, paymentIntentId);
    } catch (error: unknown) {
      this.logger.warn(
        `Cancelling replaced intent ${paymentIntentId} failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }

  // Lists the payments the calling app opened for one thing paid for, newest first
  private async referenceIntents(
    caller: PaymentCallerContext,
    referenceType: string,
    referenceId: string,
  ): Promise<PaymentIntentResponseDto[]> {
    const intents = await this.nats.send<PaymentIntentResponseDto[]>('payments', 'payments.intents.listByReference', {
      referenceType,
      referenceId,
    });
    return intents.filter(
      (intent) => intent.appId === caller.appId && (!intent.partyId || intent.partyId === caller.partyId),
    );
  }

  // Refuses a storefront url whose origin the calling app does not allow, so core's callback is no open redirect
  private async requireAllowedUrls(caller: PaymentCallerContext, input: StorefrontUrls): Promise<StorefrontUrls> {
    if (!input.returnUrl && !input.checkoutUrl) return {};
    const app = await this.appService.findInOrg(caller.appId, caller.orgId);
    return requireAllowedStorefrontUrls(app, caller.appId, input, this.logger);
  }

  // Resolves the site's legal entity when a site is in context, otherwise the legal entity header on its own
  private async resolveScope(caller: PaymentCallerContext): Promise<ResolvedScope> {
    if (caller.siteId) {
      const site = await this.siteContextResolver.resolve(caller.siteId);
      return { legalEntityId: site.legalEntityId, siteId: caller.siteId, currencyCode: site.leCurrencyCode };
    }
    if (caller.legalEntityId) return { legalEntityId: caller.legalEntityId };
    throw new BadRequestException({
      label: 'Workspace Required',
      detail: 'Payments are taken for a site or a legal entity. Send the x-site-id or x-le-id header.',
      errors: [{ field: 'x-site-id', message: 'Required when x-le-id is absent' }],
    });
  }

  // Loads an intent and hides it unless the calling app opened it
  private async findOwned(
    caller: PaymentCallerContext,
    paymentIntentId: string,
    requireParty: boolean,
  ): Promise<PaymentIntentResponseDto> {
    const intent = await this.nats.send<PaymentIntentResponseDto>('payments', 'payments.intents.get', {
      paymentIntentId,
    });
    const partyMismatch = !!intent.partyId && (caller.partyId ? intent.partyId !== caller.partyId : requireParty);
    if (intent.appId !== caller.appId || partyMismatch) {
      throw new NotFoundException({
        label: 'Payment Not Found',
        detail: 'That payment intent does not exist for this app.',
      });
    }
    return intent;
  }
}

// Converts a major-unit amount to minor units, attributing a bad value to the amount field
function toMinor(value: string, currency: string): bigint {
  return majorToMinor(value, currency as CurrencyCode, 'amount.value');
}

// Folds the key/value list into the record payments-service stores; a repeated key keeps its last value
function toMetadata(entries: KeyValueInput[] | undefined): Record<string, string> | undefined {
  if (!entries || entries.length === 0) return undefined;
  return Object.fromEntries(entries.map((entry) => [entry.key, entry.value]));
}
