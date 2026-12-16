import { type PaymentGatewayConfig, PaymentGatewayConfigKindValues } from '@/db/schema';
import { requiresWebhookVerification } from './gateway-credential-fields';

export const PaymentGatewayConfigStatusValues = {
  KEYS_NOT_VERIFIED: 'KEYS_NOT_VERIFIED',
  WAITING_FOR_WEBHOOK: 'WAITING_FOR_WEBHOOK',
  ACTIVE: 'ACTIVE',
} as const;
export type PaymentGatewayConfigStatus =
  (typeof PaymentGatewayConfigStatusValues)[keyof typeof PaymentGatewayConfigStatusValues];

type StatusFields = Pick<PaymentGatewayConfig, 'kind' | 'gatewayCode' | 'verifiedAt' | 'webhookVerifiedAt'>;

// Reports whether a config may take payments and what it still waits for; a PLATFORM row needs the key check only
export function paymentGatewayConfigStatus(row: StatusFields): PaymentGatewayConfigStatus {
  if (!row.verifiedAt) return PaymentGatewayConfigStatusValues.KEYS_NOT_VERIFIED;
  const needsWebhook = row.kind === PaymentGatewayConfigKindValues.ORG && requiresWebhookVerification(row.gatewayCode);
  if (needsWebhook && !row.webhookVerifiedAt) return PaymentGatewayConfigStatusValues.WAITING_FOR_WEBHOOK;
  return PaymentGatewayConfigStatusValues.ACTIVE;
}
