import { createHash } from 'node:crypto';
import { type CurrencyCode, minorToMajor } from '@vritti/api-sdk/money';
import type { DeliveryStatusValue } from '@/modules/logistics-gateway/delivery-check/dto/response/delivery-check-response.dto';
import type { DeliveryStatus } from '@/modules/logistics-gateway/delivery-check/graphql/delivery-check.type';
import type { CheckoutStatusResponseDto } from './dto/response/checkout-response.dto';
import type { PaymentIntentResponseDto } from './dto/response/payment-intent-response.dto';
import type { Checkout, CheckoutStatus, PaymentIntent, PaymentIntentStatus } from './graphql/payment-intent.type';

export interface PaymentCallerContext {
  orgId: string;
  appId: string;
  partyId?: string;
  siteId?: string;
  legalEntityId?: string;
  origin?: string;
}

export interface CheckoutDelivery {
  postalCode: string | null;
  deliveryStatus: DeliveryStatusValue;
}

export const GATEWAY_WEBHOOK_CHECK_REFERENCE_TYPE = 'vritti.webhook-check';

const HOSTED_CALLBACK_GATEWAYS = new Set(['razorpay', 'hdfc-razorpay']);

// Scopes the caller's idempotency key to its app and party, so two apps or shoppers never collide on one intent
export function namespacedIdempotencyKey(caller: PaymentCallerContext, clientKey: string): string {
  return createHash('sha256')
    .update(`${caller.appId}|${caller.partyId ?? ''}|${clientKey}`)
    .digest('hex');
}

// Returns the paths of core's hosted checkout callback for an intent, since core does not know its public origin
export function checkoutCallbackPaths(orgId: string, paymentIntentId: string) {
  const base = `/payments/checkout/${orgId}/${paymentIntentId}`;
  return { callbackPath: `${base}/callback`, cancelPath: `${base}/cancel` };
}

// Builds core's hosted checkout callback base for the organization on the http(s) origin the caller reached core on
export function checkoutCallbackBaseFor(origin: string | undefined, orgId: string): { checkoutCallbackBase?: string } {
  if (!origin) return {};
  try {
    const url = new URL(origin);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return {};
    return { checkoutCallbackBase: `${url.origin}/payments/checkout/${orgId}` };
  } catch {
    return {};
  }
}

// Shapes a payments-service intent for the storefront: launch data as a JSON string, failure folded into one object
export function toPaymentIntent(intent: PaymentIntentResponseDto, orgId: string): PaymentIntent {
  return {
    id: intent.id,
    status: intent.status as PaymentIntentStatus,
    amount: intent.amount,
    reference: intent.reference,
    description: intent.description,
    gatewayCode: intent.gatewayCode,
    method: intent.method,
    checkoutId: intent.targetId ?? null,
    checkout: toCheckout(intent, orgId),
    failure:
      intent.failureCode || intent.failureMessage ? { code: intent.failureCode, message: intent.failureMessage } : null,
    paidAt: intent.succeededAt,
    expiresAt: intent.expiresAt,
    createdAt: intent.createdAt,
  };
}

// Shapes what the browser opens the gateway's checkout with, through core's hosted callback when the store gave a page
export function toCheckout(intent: PaymentIntentResponseDto, orgId: string): PaymentIntent['checkout'] {
  if (!intent.launch) return null;
  const { gateway, ...launch } = intent.launch;
  const gatewayCode = typeof gateway === 'string' ? gateway : intent.gatewayCode;
  // Only an intent the storefront gave somewhere to come back to is sent through core's hosted callback
  const hosted = (intent.returnUrl || intent.retryUrl) && HOSTED_CALLBACK_GATEWAYS.has(gatewayCode);
  const paths = hosted ? checkoutCallbackPaths(orgId, intent.id) : { callbackPath: null, cancelPath: null };
  return { gateway: gatewayCode, payload: JSON.stringify(launch), ...paths };
}

// Shapes a commerce checkout for the storefront, with the payment opened for it when there is one
export function toCheckoutResult(
  checkout: CheckoutStatusResponseDto,
  paymentIntent: PaymentIntent | null,
  delivery: CheckoutDelivery,
): Checkout {
  return {
    id: checkout.checkoutId,
    status: checkout.status as CheckoutStatus,
    deliveryStatus: delivery.deliveryStatus as DeliveryStatus,
    currencyCode: checkout.currencyCode,
    total: checkout.total,
    sites: checkout.sites.map((share) => ({
      siteId: share.siteId,
      legalEntityId: share.legalEntityId,
      subtotal: {
        currency: checkout.currencyCode,
        value: minorToMajor(BigInt(share.subtotalMinor), checkout.currencyCode as CurrencyCode),
      },
    })),
    expiresAt: checkout.expiresAt,
    paidAt: checkout.paidAt,
    partyAddressId: checkout.partyAddressId ?? null,
    customer: {
      name: checkout.customer?.name ?? null,
      phone: checkout.customer?.phone ?? null,
      email: checkout.customer?.email ?? null,
    },
    orders: checkout.orders.map((order) => ({
      siteId: order.siteId,
      orderId: order.orderId,
      orderNumber: order.orderNumber,
    })),
    paymentIntent,
  };
}
