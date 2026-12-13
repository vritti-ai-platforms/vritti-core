import type { CheckoutCodOffer, PaymentIntent } from '@vritti/vap-sdk';
import { COD_CHOICE, type PaymentFormData } from '../schemas/checkout.js';
import { methodsOf } from './plugins.js';

// What the payment form starts on: the gateway last tried when still on offer, else the first; its method last tried,
// else the gateway's first
export function paymentDefaults(
  gateways: string[],
  last: PaymentIntent | null,
  cod?: CheckoutCodOffer | null,
): PaymentFormData {
  // Starts on cash on delivery when it is the only way this checkout can be paid
  if (gateways.length === 0 && cod?.enabled) return { gatewayCode: COD_CHOICE, paymentMethod: '' };
  const gatewayCode = last && gateways.includes(last.gatewayCode) ? last.gatewayCode : (gateways[0] ?? '');
  const methods = gatewayCode ? methodsOf(gatewayCode) : [];
  const paymentMethod =
    last?.method && last.gatewayCode === gatewayCode && methods.includes(last.method)
      ? last.method
      : (methods[0] ?? '');
  return { gatewayCode, paymentMethod };
}
