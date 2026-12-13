import type { OrderAddress, OrderType } from '@/db/schema';

// One line of a paid order, priced as the checkout froze it
export interface PaidOrderLine {
  offeringId: string | null;
  offeringVariantId: string | null;
  name: string;
  code: string | null;
  quantity: number;
  unitPrice: bigint;
}

export interface CheckoutOrderInput {
  partyId: string;
  currencyCode: string;
  type: OrderType;
  customerName: string | null;
  customerPhone: string | null;
  shipmentAddress: OrderAddress | null;
  notes: string | null;
  lines: PaidOrderLine[];
  checkoutId: string;
}

// An order placed already paid — one store's share of a converted checkout
export interface PaidOrderInput extends CheckoutOrderInput {
  paymentIntentId: string;
  // When the money landed: the moment the order is placed in the store's queue
  paidAt: Date;
  // True when the checkout had been cancelled before its payment landed — the order is flagged for staff review
  needsReview: boolean;
}

export interface CodOrderInput extends CheckoutOrderInput {
  placedAt: Date;
}
