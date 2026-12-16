export const PaymentGatewayConfigStatusValues = {
  KEYS_NOT_VERIFIED: 'KEYS_NOT_VERIFIED',
  WAITING_FOR_WEBHOOK: 'WAITING_FOR_WEBHOOK',
  ACTIVE: 'ACTIVE',
} as const;
export type PaymentGatewayConfigStatus =
  (typeof PaymentGatewayConfigStatusValues)[keyof typeof PaymentGatewayConfigStatusValues];
