import type { ApolloClient } from '@apollo/client';
import { VapError } from '../errors.js';
import type { CartFieldsFragment } from '../gql/graphql.js';
import {
  ADD_TO_CART,
  CART_QUANTITIES_QUERY,
  CART_QUERY,
  CLEAR_CART,
  REMOVE_FROM_CART,
  SELECT_CART_STORE,
  UPDATE_CART_ITEM,
} from '../graphql/cart.js';
import { requireData, run } from '../transport/errors.js';
import { contextForScope, type Money, type RequestContext, requireChannel } from '../types.js';

export type CartItem = {
  id: string;
  // The site the line ships from; null while no site can supply it
  siteId: string | null;
  // The catalog row the line is priced from, or null once the catalog stops listing it
  catalogListingId: string | null;
  quantity: number;
  name: string;
  code: string;
  unitPrice: Money | null;
  lineTotal: Money | null;
  isAvailable: boolean;
};

// The cart's lines that ship from one site, with the gateways that site takes payments through
export type CartSite = {
  siteId: string;
  siteName: string;
  items: CartItem[];
  // Totals only the lines that can be bought
  subtotal: Money;
  itemCount: number;
  // Gateway codes this store accepts, e.g. "razorpay"
  gateways: string[];
};

export type Cart = {
  currencyCode: string;
  // The store the shopper chose to buy from; null when each line ships from its own site
  selectedSiteId: string | null;
  // One entry per site the cart's lines ship from; a site with no lines is left out
  sites: CartSite[];
  // The lines no site can supply yet; they cannot be bought
  unassignedItems: CartItem[];
  // Every line in one list, for a page that does not group them by site
  items: CartItem[];
  // Totals only the lines that can be bought, across every store
  subtotal: Money;
  itemCount: number;
  checkout: {
    // Gateway codes that pay for every store in one payment. Empty when the stores share none, and the cart cannot
    // be checked out as one until a store's lines are removed
    gateways: string[];
  };
  // Each gateway code above, once, with its logo as uploaded to the gateway catalog (null when none is)
  gatewayLogos: { gatewayCode: string; logoUrl: string | null }[];
};

// Core's cart, with every line also flattened into one list
export function toCart(raw: CartFieldsFragment): Cart {
  const sites: CartSite[] = raw.sites.map((site) => ({
    siteId: site.siteId,
    siteName: site.siteName,
    items: site.items.map((item) => toCartItem(item, site.siteId)),
    subtotal: { currency: site.subtotal.currency, value: site.subtotal.value },
    itemCount: site.itemCount,
    gateways: [...site.gateways],
  }));
  const unassignedItems = raw.unassignedItems.map((item) => toCartItem(item, null));
  return {
    currencyCode: raw.currencyCode,
    selectedSiteId: raw.selectedSiteId ?? null,
    sites,
    unassignedItems,
    items: [...sites.flatMap((site) => site.items), ...unassignedItems],
    subtotal: { currency: raw.subtotal.currency, value: raw.subtotal.value },
    itemCount: raw.itemCount,
    checkout: { gateways: [...raw.checkout.gateways] },
    gatewayLogos: raw.gatewayLogos.map((entry) => ({ gatewayCode: entry.gatewayCode, logoUrl: entry.logoUrl ?? null })),
  };
}

function toCartItem(raw: CartFieldsFragment['sites'][number]['items'][number], siteId: string | null): CartItem {
  return {
    id: raw.id,
    siteId,
    catalogListingId: raw.catalogListingId ?? null,
    quantity: raw.quantity,
    name: raw.name,
    code: raw.code,
    unitPrice: raw.unitPrice ? { currency: raw.unitPrice.currency, value: raw.unitPrice.value } : null,
    lineTotal: raw.lineTotal ? { currency: raw.lineTotal.currency, value: raw.lineTotal.value } : null,
    isAvailable: raw.isAvailable,
  };
}

export type CartQuantity = {
  code: string;
  quantity: number;
};

// One party's cart with a sales organization in one of its channels. Each line ships from its own site.
export function createCartOperations(client: ApolloClient, context: RequestContext = {}, channel?: string | null) {
  // Resolved per call: a storefront with no sales organization configured must still be able to use everything else
  const requestContext = () => ({ requestContext: contextForScope(context, 'salesOrg') });
  const channelId = () => requireChannel(channel);

  // Refused here rather than at core, so a caller that forgot `forContext` gets a message naming the mistake instead of
  // a uniform "sign in" from the far end of a signed request.
  const requireParty = (): void => {
    if (!context.partyId) {
      throw new VapError('This needs a signed-in party — use sdk.forContext({ partyId }).', 'No Party', 401);
    }
  };

  return {
    // The cart, or an empty one for a party who has added nothing.
    async items(): Promise<Cart> {
      requireParty();
      return run(() =>
        client
          .query({ query: CART_QUERY, variables: { input: { channelId: channelId() } }, context: requestContext() })
          .then((r) => toCart(requireData(r.data).cart)),
      );
    },
    // Adds a listing, or raises the quantity of the line already there.
    async add(code: string, quantity = 1): Promise<Cart> {
      requireParty();
      return run(() =>
        client
          .mutate({
            mutation: ADD_TO_CART,
            variables: { input: { code, quantity, channelId: channelId() } },
            context: requestContext(),
          })
          .then((r) => toCart(requireData(r.data).addToCart)),
      );
    },
    // Sets a line to an exact quantity — not a delta.
    async update(code: string, quantity: number): Promise<Cart> {
      requireParty();
      return run(() =>
        client
          .mutate({
            mutation: UPDATE_CART_ITEM,
            variables: { input: { code, quantity, channelId: channelId() } },
            context: requestContext(),
          })
          .then((r) => toCart(requireData(r.data).updateCartItem)),
      );
    },
    // Sets the store the shopper buys from, so every line ships from it; null lets each line ship from its own site.
    async selectStore(siteId: string | null): Promise<Cart> {
      requireParty();
      return run(() =>
        client
          .mutate({
            mutation: SELECT_CART_STORE,
            variables: { input: { channelId: channelId(), siteId } },
            context: requestContext(),
          })
          .then((r) => toCart(requireData(r.data).selectCartStore)),
      );
    },
    async remove(code: string): Promise<Cart> {
      requireParty();
      return run(() =>
        client
          .mutate({
            mutation: REMOVE_FROM_CART,
            variables: { input: { code, channelId: channelId() } },
            context: requestContext(),
          })
          .then((r) => toCart(requireData(r.data).removeFromCart)),
      );
    },
    async clear(): Promise<Cart> {
      requireParty();
      return run(() =>
        client
          .mutate({ mutation: CLEAR_CART, variables: { input: { channelId: channelId() } }, context: requestContext() })
          .then((r) => toCart(requireData(r.data).clearCart)),
      );
    },
    // How many of each product is in the cart — for a product page's stepper.
    async quantities(): Promise<CartQuantity[]> {
      requireParty();
      return run(() =>
        client
          .query({
            query: CART_QUANTITIES_QUERY,
            variables: { input: { channelId: channelId() } },
            context: requestContext(),
          })
          .then((r) => requireData(r.data).cartQuantities as CartQuantity[]),
      );
    },
  };
}

export type CartOperations = ReturnType<typeof createCartOperations>;
