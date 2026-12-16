const BASE_GATEWAY_CREDENTIAL_FIELDS = {
  razorpay: { keyIdField: 'key_id', fields: ['key_id', 'key_secret'] },
  cashfree: { keyIdField: 'app_id', fields: ['app_id', 'secret_key'] },
  payu: { keyIdField: 'merchant_key', fields: ['merchant_key', 'salt'] },
  phonepe: { keyIdField: 'merchant_id', fields: ['merchant_id', 'client_id', 'client_secret'] },
  easebuzz: { keyIdField: 'key', fields: ['key', 'salt', 'environment'] },
} as const;

export const GATEWAY_CREDENTIAL_FIELDS = {
  ...BASE_GATEWAY_CREDENTIAL_FIELDS,
  'hdfc-razorpay': BASE_GATEWAY_CREDENTIAL_FIELDS.razorpay,
  'hdfc-cashfree': BASE_GATEWAY_CREDENTIAL_FIELDS.cashfree,
} as const;

export type GatewayCode = keyof typeof GATEWAY_CREDENTIAL_FIELDS;

const WEBHOOK_SIGNING_CREDENTIAL: Readonly<Record<string, string>> = {
  cashfree: 'secret_key',
  'hdfc-cashfree': 'secret_key',
  easebuzz: 'salt',
};

const WEBHOOK_URL_PER_PAYMENT: ReadonlySet<string> = new Set(['cashfree', 'hdfc-cashfree']);

const PAYOUT_ACCOUNT_NOT_LOOKED_UP: ReadonlySet<string> = new Set(['easebuzz']);

const MODAL_CHECKOUT_GATEWAYS: ReadonlySet<string> = new Set(['razorpay', 'cashfree', 'easebuzz']);

// Reports whether a gateway's checkout can open as a window on the store's page
export function supportsModalCheckout(gatewayCode: string): boolean {
  return MODAL_CHECKOUT_GATEWAYS.has(gatewayCode);
}

// Returns the credential a gateway signs webhooks with, when it has no webhook secret of its own
export function webhookSigningCredential(gatewayCode: string): string | undefined {
  return WEBHOOK_SIGNING_CREDENTIAL[gatewayCode];
}

// Reports whether a gateway signs its webhooks with a secret of its own, set in its dashboard beside our URL
export function requiresWebhookSecret(gatewayCode: string): boolean {
  return webhookSigningCredential(gatewayCode) === undefined;
}

// Reports whether a gateway's webhook URL is registered by hand in its dashboard, so a signed webhook must prove it
export function requiresWebhookVerification(gatewayCode: string): boolean {
  return !WEBHOOK_URL_PER_PAYMENT.has(gatewayCode);
}

// Reports whether a payout account is looked up at the gateway before it is stored
export function looksUpPayoutAccount(gatewayCode: string): boolean {
  return !PAYOUT_ACCOUNT_NOT_LOOKED_UP.has(gatewayCode);
}

// Narrows an arbitrary code to one of the supported gateways
export function isSupportedGateway(code: string): code is GatewayCode {
  return Object.hasOwn(GATEWAY_CREDENTIAL_FIELDS, code);
}
