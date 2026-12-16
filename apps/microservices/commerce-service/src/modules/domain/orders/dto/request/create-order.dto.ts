import type { Address } from '@vritti/api-sdk/address';
import { OrderTypeValues } from '@/db/schema';

// The order types staff take an order for: delivered to the customer, or picked up at the store
export const STAFF_ORDER_TYPES = [OrderTypeValues.DELIVERY, OrderTypeValues.TAKEAWAY] as const;
export type StaffOrderType = (typeof STAFF_ORDER_TYPES)[number];

export type DeliveryAddressInput = Address & { postalCode: string };

interface StaffOrderCustomerInput {
  partyId: string;
  customerName: string;
  customerPhone: string;
  notes?: string | null;
}

export type CreateOrderInput =
  | (StaffOrderCustomerInput & { type: typeof OrderTypeValues.DELIVERY; shipmentAddress: DeliveryAddressInput })
  | (StaffOrderCustomerInput & { type: typeof OrderTypeValues.TAKEAWAY });
