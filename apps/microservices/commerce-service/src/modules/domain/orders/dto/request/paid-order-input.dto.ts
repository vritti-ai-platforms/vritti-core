import type { Address } from '@vritti/api-sdk/address';
import type { ExchangeRatio, FrozenPriceStep, OrderType } from '@/db/schema';

// One line of a paid order, priced as the checkout froze it: what is charged for its whole quantity with the tax in
// it, the price per unit before tax, and the steps of the pricing scheme that led there
export interface PaidOrderLine {
  offeringId: string | null;
  offeringVariantId: string | null;
  name: string;
  code: string | null;
  quantity: number;
  unitPrice: bigint;
  lineTotal: bigint;
  taxValue: bigint;
  priceSteps: FrozenPriceStep[];
}

export interface CheckoutOrderInput {
  partyId: string;
  currencyCode: string;
  // What the order's currency is worth in the currency of its site's legal entity
  exchangeRate: ExchangeRatio;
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
