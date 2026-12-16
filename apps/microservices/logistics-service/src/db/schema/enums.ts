import { logisticsSchema } from './logistics-schema';

// Where a shipment stands, in our own words: every provider's statuses are mapped onto these
export const shipmentStatusEnum = logisticsSchema.enum('shipment_status', [
  'PICKUP_PENDING',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'DELIVERY_FAILED',
  'RETURNING',
  'RETURNED',
  'CANCELLED',
  'LOST',
]);
// Which of a provider's systems the shipment was booked on; it is tracked and cancelled on the same one
export const logisticsAccountModeEnum = logisticsSchema.enum('logistics_account_mode', ['TEST', 'LIVE']);
export const logisticsPricingBasisEnum = logisticsSchema.enum('logistics_pricing_basis', [
  'PER_PACKAGE',
  'TOTAL_WEIGHT',
]);
export const shipmentPaymentModeEnum = logisticsSchema.enum('shipment_payment_mode', ['PREPAID', 'COD']);
export const webhookEventStatusEnum = logisticsSchema.enum('webhook_event_status', [
  'RECEIVED',
  'PROCESSED',
  'IGNORED',
  'FAILED',
]);

export type ShipmentStatus = (typeof shipmentStatusEnum.enumValues)[number];
export type LogisticsAccountMode = (typeof logisticsAccountModeEnum.enumValues)[number];
export type LogisticsPricingBasis = (typeof logisticsPricingBasisEnum.enumValues)[number];
export type ShipmentPaymentMode = (typeof shipmentPaymentModeEnum.enumValues)[number];
export type WebhookEventStatus = (typeof webhookEventStatusEnum.enumValues)[number];

export const ShipmentStatusValues = {
  // Booked with the provider, which has not collected the parcel yet
  PICKUP_PENDING: 'PICKUP_PENDING' as const,
  // The provider has the parcel
  IN_TRANSIT: 'IN_TRANSIT' as const,
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY' as const,
  DELIVERED: 'DELIVERED' as const,
  // A delivery attempt failed; the provider tries again or the parcel is sent back
  DELIVERY_FAILED: 'DELIVERY_FAILED' as const,
  // On its way back to the sender
  RETURNING: 'RETURNING' as const,
  RETURNED: 'RETURNED' as const,
  CANCELLED: 'CANCELLED' as const,
  LOST: 'LOST' as const,
};
export const LogisticsAccountModeValues = {
  TEST: 'TEST' as const,
  LIVE: 'LIVE' as const,
};
export const LogisticsPricingBasisValues = {
  PER_PACKAGE: 'PER_PACKAGE',
  TOTAL_WEIGHT: 'TOTAL_WEIGHT',
} as const satisfies Record<LogisticsPricingBasis, LogisticsPricingBasis>;
export const ShipmentPaymentModeValues = {
  PREPAID: 'PREPAID' as const,
  COD: 'COD' as const,
};
export const WebhookEventStatusValues = {
  RECEIVED: 'RECEIVED' as const,
  PROCESSED: 'PROCESSED' as const,
  IGNORED: 'IGNORED' as const,
  FAILED: 'FAILED' as const,
};
