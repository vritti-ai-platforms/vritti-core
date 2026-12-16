export const PaymentChannelTypeValues = {
  APP: 'APP',
  POS: 'POS',
  B2B: 'B2B',
} as const;
export type PaymentChannelType = (typeof PaymentChannelTypeValues)[keyof typeof PaymentChannelTypeValues];

export const PaymentGatewayConfigKindValues = {
  PLATFORM: 'PLATFORM',
  ORG: 'ORG',
} as const;
export type PaymentGatewayConfigKind =
  (typeof PaymentGatewayConfigKindValues)[keyof typeof PaymentGatewayConfigKindValues];

export const PaymentCheckoutModeValues = {
  HOSTED: 'HOSTED',
  MODAL: 'MODAL',
} as const;
export type PaymentCheckoutMode = (typeof PaymentCheckoutModeValues)[keyof typeof PaymentCheckoutModeValues];
