import { coreSchema } from './core-schema';

export const userStatusEnum = coreSchema.enum('user_status', ['PENDING', 'ACTIVE', 'SUSPENDED']);
export const sessionTypeEnum = coreSchema.enum('session_type', ['WEB', 'SET_PASSWORD', 'RESET', 'MOBILE']);

export type UserStatus = (typeof userStatusEnum.enumValues)[number];
export type SessionType = (typeof sessionTypeEnum.enumValues)[number];

export const UserStatusValues = {
  PENDING: 'PENDING' as const,
  ACTIVE: 'ACTIVE' as const,
  SUSPENDED: 'SUSPENDED' as const,
};

export const SessionTypeValues = {
  WEB: 'WEB' as const,
  SET_PASSWORD: 'SET_PASSWORD' as const,
  RESET: 'RESET' as const,
  MOBILE: 'MOBILE' as const,
};

export const appTypeEnum = coreSchema.enum('app_type', ['GRAPHQL', 'HTTP']);

export type AppType = (typeof appTypeEnum.enumValues)[number];

export const AppTypeValues = {
  GRAPHQL: 'GRAPHQL' as const,
  HTTP: 'HTTP' as const,
};

export const orgPlanEnum = coreSchema.enum('org_plan', ['FREE', 'PRO', 'ENTERPRISE']);
export const orgSizeEnum = coreSchema.enum('org_size', ['0-10', '10-20', '20-50', '50-100', '100-500', '500+']);

export type OrgPlan = (typeof orgPlanEnum.enumValues)[number];
export type OrgSize = (typeof orgSizeEnum.enumValues)[number];

export const OrgPlanValues = {
  FREE: 'FREE',
  PRO: 'PRO',
  ENTERPRISE: 'ENTERPRISE',
} as const satisfies Record<OrgPlan, OrgPlan>;
export const OrgSizeValues = {
  s0_10: '0-10' as const,
  s10_20: '10-20' as const,
  s20_50: '20-50' as const,
  s50_100: '50-100' as const,
  s100_500: '100-500' as const,
  s500plus: '500+' as const,
};

export const siteTypeEnum = coreSchema.enum('site_type', ['OUTLET', 'WAREHOUSE', 'PRODUCTION']);
export const assignmentTypeEnum = coreSchema.enum('assignment_type', ['DIRECT', 'INHERITED']);
export const scopeTypeEnum = coreSchema.enum('scope_type', ['ORG', 'LE', 'PURCHASING_ORG', 'SITE_GROUP', 'SITE']);

export type SiteType = (typeof siteTypeEnum.enumValues)[number];
export type AssignmentType = (typeof assignmentTypeEnum.enumValues)[number];
export type ScopeType = (typeof scopeTypeEnum.enumValues)[number];

export const ScopeTypeValues = {
  ORG: 'ORG' as const,
  LE: 'LE' as const,
  PURCHASING_ORG: 'PURCHASING_ORG' as const,
  SITE_GROUP: 'SITE_GROUP' as const,
  SITE: 'SITE' as const,
};

export const SiteTypeValues = {
  OUTLET: 'OUTLET' as const,
  WAREHOUSE: 'WAREHOUSE' as const,
  PRODUCTION: 'PRODUCTION' as const,
};

export const AssignmentTypeValues = {
  DIRECT: 'DIRECT' as const,
  INHERITED: 'INHERITED' as const,
};

export const mediaStatusEnum = coreSchema.enum('media_status', ['PENDING', 'READY', 'FAILED', 'DELETED']);
export type MediaStatus = (typeof mediaStatusEnum.enumValues)[number];
export const MediaStatusValues = {
  PENDING: 'PENDING',
  READY: 'READY',
  FAILED: 'FAILED',
  DELETED: 'DELETED',
} as const satisfies Record<MediaStatus, MediaStatus>;

export const pickStrategyEnum = coreSchema.enum('pick_strategy', ['FEFO', 'FIFO', 'LIFO']);
export type PickStrategy = (typeof pickStrategyEnum.enumValues)[number];
export const PickStrategyValues = {
  FEFO: 'FEFO' as const,
  FIFO: 'FIFO' as const,
  LIFO: 'LIFO' as const,
};

export const taxRegimeEnum = coreSchema.enum('tax_regime', ['GST', 'VAT', 'SALES_TAX', 'NONE']);
export type TaxRegime = (typeof taxRegimeEnum.enumValues)[number];
export const TaxRegimeValues = {
  GST: 'GST' as const,
  VAT: 'VAT' as const,
  SALES_TAX: 'SALES_TAX' as const,
  NONE: 'NONE' as const,
};

// The sales channel a payment comes through; a payout account may narrow itself to one
export const paymentChannelEnum = coreSchema.enum('payment_channel', ['APP', 'POS', 'B2B']);
export type PaymentChannelType = (typeof paymentChannelEnum.enumValues)[number];
export const PaymentChannelTypeValues = {
  APP: 'APP' as const,
  POS: 'POS' as const,
  B2B: 'B2B' as const,
};

export const paymentGatewayConfigKindEnum = coreSchema.enum('payment_gateway_config_kind', ['PLATFORM', 'ORG']);
export type PaymentGatewayConfigKind = (typeof paymentGatewayConfigKindEnum.enumValues)[number];
export const PaymentGatewayConfigKindValues = {
  PLATFORM: 'PLATFORM' as const,
  ORG: 'ORG' as const,
};

// How a gateway's checkout opens in the shopper's browser: HOSTED leaves the store for the gateway's own page, MODAL
// opens the gateway's payment window on the store's page
export const paymentCheckoutModeEnum = coreSchema.enum('payment_checkout_mode', ['HOSTED', 'MODAL']);
export type PaymentCheckoutMode = (typeof paymentCheckoutModeEnum.enumValues)[number];
export const PaymentCheckoutModeValues = {
  HOSTED: 'HOSTED' as const,
  MODAL: 'MODAL' as const,
};

// Which of a logistics provider's systems an account belongs to: its test system or its live one
export const logisticsAccountModeEnum = coreSchema.enum('logistics_account_mode', ['TEST', 'LIVE']);
export type LogisticsAccountMode = (typeof logisticsAccountModeEnum.enumValues)[number];
export const LogisticsAccountModeValues = {
  TEST: 'TEST' as const,
  LIVE: 'LIVE' as const,
};

export const logisticsPricingBasisEnum = coreSchema.enum('logistics_pricing_basis', ['PER_PACKAGE', 'TOTAL_WEIGHT']);
export type LogisticsPricingBasis = (typeof logisticsPricingBasisEnum.enumValues)[number];
export const LogisticsPricingBasisValues = {
  PER_PACKAGE: 'PER_PACKAGE' as const,
  TOTAL_WEIGHT: 'TOTAL_WEIGHT' as const,
};

// External services an organization can provision — features declare the ones they depend on
export const serviceTypeEnum = coreSchema.enum('service_type', ['GITEA']);
export type ServiceType = (typeof serviceTypeEnum.enumValues)[number];
export const ServiceTypeValues = {
  GITEA: 'GITEA' as const,
};

export const webhookDeliveryStatusEnum = coreSchema.enum('webhook_delivery_status', ['PENDING', 'DELIVERED', 'FAILED']);
export type WebhookDeliveryStatus = (typeof webhookDeliveryStatusEnum.enumValues)[number];
export const WebhookDeliveryStatusValues = {
  PENDING: 'PENDING' as const,
  DELIVERED: 'DELIVERED' as const,
  FAILED: 'FAILED' as const,
};
