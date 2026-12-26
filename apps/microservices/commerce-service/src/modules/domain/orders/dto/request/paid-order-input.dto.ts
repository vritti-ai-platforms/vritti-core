import type { Address } from '@vritti/api-sdk/address';
import type { OrderType } from '@/db/schema';

// One line of a paid order, priced as the checkout froze it: the value of its whole quantity, and the price per unit
// that value came to
export interface PaidOrderLine {
  offeringId: string | null;
  offeringVariantId: string | null;
  name: string;
  code: string | null;
  quantity: number;
  unitPrice: bigint;
  lineTotal: bigint;
}

export interface CheckoutOrderInput {
  partyId: string;
  currencyCode: string;
  type: OrderType;
  customerName: string | null;
  customerPhone: string | null;
  shipmentAddress: Address | null;
  notes: string | null;
  lines: PaidOrderLine[];
  checkoutId: string;
  // The sales organization and channel the checkout sold through; none on a checkout from before carts moved there
  salesOrganizationId: string | null;
  distributionChannelId: string | null;
}

// An order placed already paid — one store's share of a converted checkout
export interface PaidOrderInput extends CheckoutOrderInput {
  paymentIntentId: string;
  // When the money landed: the moment the order is placed in the store's queue
  paidAt: Date;
  // True when the checkout had been cancelled before its payment landed — the order is flagged for staff review
  needsReview: boolean;
}
