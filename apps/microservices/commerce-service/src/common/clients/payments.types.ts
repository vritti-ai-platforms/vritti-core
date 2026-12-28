export const PaymentIntentStatusValues = {
  CREATED: 'CREATED',
  REQUIRES_ACTION: 'REQUIRES_ACTION',
  PROCESSING: 'PROCESSING',
  SUCCEEDED: 'SUCCEEDED',
  FAILED: 'FAILED',
  CANCELED: 'CANCELED',
  EXPIRED: 'EXPIRED',
  REFUND_PENDING: 'REFUND_PENDING',
  REFUNDED: 'REFUNDED',
  REFUND_FAILED: 'REFUND_FAILED',
} as const;
export type PaymentIntentStatus = (typeof PaymentIntentStatusValues)[keyof typeof PaymentIntentStatusValues];

export const PAYMENT_SUCCEEDED_EVENT = 'payment_intent.succeeded';

export interface PaymentMoney {
  currency: string;
  value: string;
}

export interface PaymentIntentDto {
  id: string;
  legalEntityId: string | null;
  siteId: string | null;
  appId: string | null;
  partyId: string | null;
  reference: { type: string; id: string };
  targetId?: string | null;
  description: string | null;
  configId: string;
  gatewayCode: string;
  type: string;
  idempotencyKey: string;
  receipt: string;
  amount: PaymentMoney;
  fee: PaymentMoney;
  tax: PaymentMoney;
  status: PaymentIntentStatus;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  launch: Record<string, unknown> | null;
  method: string | null;
  customer: { name?: string; email?: string; phone?: string } | null;
  metadata: Record<string, string> | null;
  returnUrl?: string | null;
  retryUrl?: string | null;
  failureCode: string | null;
  failureMessage: string | null;
  succeededAt: string | null;
  refundedAt?: string | null;
  refundReference?: string | null;
  refundFailureMessage?: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentEventPayload {
  paymentIntentId: string;
  appId: string | null;
  partyId: string | null;
  legalEntityId: string | null;
  siteId: string | null;
  configId: string;
  reference: { type: string; id: string };
  amount: PaymentMoney;
  method: string | null;
  providerPaymentId: string | null;
  paidAt: string | null;
  failure: { code: string | null; message: string | null } | null;
  metadata: Record<string, string> | null;
  late?: boolean;
}

export interface PaymentEventDto {
  id: string;
  intentId: string;
  type: string;
  payload: PaymentEventPayload;
  createdAt: string;
}

export interface IntentWithEvents {
  intent: PaymentIntentDto;
  events: PaymentEventDto[];
}

export interface PayableGateway {
  gatewayCode: string;
  paymentGatewayConfigId: string;
  logoUrl: string | null;
}

export interface PayoutAccountRowDto {
  id: string;
  legalEntityId: string;
  paymentGatewayConfigId: string;
  bankAccountId: string;
  gatewayCode: string;
  gatewayAccountId: string;
  isMainAccount: boolean;
  gateway: { id: string; kind: 'PLATFORM' | 'ORG'; gatewayCode: string };
  payoutChannelCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PayoutAccountConflicts {
  gatewayCodeTaken: boolean;
  gatewayAccountHolder: { legalEntityId: string } | null;
}

export interface PayoutChannelRowDto {
  id: string;
  legalEntityId: string;
  siteId: string | null;
  appId: string | null;
  channel: string | null;
  bankAccountId: string;
  payoutAccountIds: string[];
  createdAt: string;
  updatedAt: string;
}

export const PaymentPartRefundStatusValues = {
  PENDING: 'PENDING',
  REFUNDED: 'REFUNDED',
  FAILED: 'FAILED',
} as const;
export type PaymentPartRefundStatus =
  (typeof PaymentPartRefundStatusValues)[keyof typeof PaymentPartRefundStatusValues];

export interface PaymentPartRefundDto {
  id: string;
  paymentIntentId: string;
  referenceId: string;
  amount: PaymentMoney;
  status: PaymentPartRefundStatus;
  providerRefundId: string | null;
  failureMessage: string | null;
  refundedAt: string | null;
}
