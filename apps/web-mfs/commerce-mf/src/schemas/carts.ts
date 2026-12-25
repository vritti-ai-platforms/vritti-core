import type { CurrencyAmount } from '@vritti/quantum-ui/format';
import type { TableResponse } from '@vritti/quantum-ui/types/api-response';
import { z, zodNumericField } from '@vritti/quantum-ui/zod';

export interface CartData {
  id: string;
  salesOrganizationId: string;
  distributionChannelId: string;
  distributionChannelName: string;
  legalEntityId: string;
  selectedSiteId: string | null;
  selectedSiteName: string | null;
  partyId: string;
  partyName: string;
  checkoutStartedAt: string | null;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}
export type CartsTableResponse = TableResponse<CartData>;

export interface CartCreated {
  id: string;
}

export interface CartCounts {
  itemCount: number;
}

export interface CartLineData {
  id: string;
  catalogListingId: string | null;
  offeringVariantId: string;
  quantity: number;
  name: string;
  code: string;
  deliveringSiteId: string | null;
  deliveringSiteName: string | null;
  unitPrice: CurrencyAmount | null;
  lineTotal: CurrencyAmount | null;
  isAvailable: boolean;
}
export type CartLinesTableResponse = TableResponse<CartLineData>;

export interface CartLinesData {
  currencyCode: string;
  selectedSiteId: string | null;
  items: CartLineData[];
  subtotal: CurrencyAmount;
  itemCount: number;
}

export const openCartSchema = z.object({
  distributionChannelId: z.uuid('Channel is required'),
  partyId: z.uuid('Customer is required'),
});
export type OpenCartFormData = z.infer<typeof openCartSchema>;

const quantityField = zodNumericField({ min: 1, max: 99, integer: true });

export const addCartLineSchema = z.object({
  offeringId: z.uuid('Product is required'),
  offeringVariantId: z.uuid('Variant is required'),
  quantity: quantityField,
});
export type AddCartLineFormInput = z.input<typeof addCartLineSchema>;
export type AddCartLineFormData = z.output<typeof addCartLineSchema>;

export const cartLineQuantitySchema = z.object({ quantity: quantityField });
export type CartLineQuantityFormInput = z.input<typeof cartLineQuantitySchema>;
export type CartLineQuantityFormData = z.output<typeof cartLineQuantitySchema>;

export interface AddCartLinePayload {
  cartId: string;
  offeringVariantId: string;
  quantity: number;
}
export interface CartLineRef {
  cartId: string;
  offeringVariantId: string;
}
