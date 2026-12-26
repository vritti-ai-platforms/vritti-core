import { Injectable, Logger } from '@nestjs/common';
import { type CurrencyCode, majorToMinor, minorToMajor } from '@vritti/api-sdk/money';
import { NatsClientService } from '@vritti/api-sdk/nats';
import { OwnerNameService } from '@/owner-names/owner-name.service';
import type { CatalogListing } from '../graphql/catalog-listing.type';
import type {
  CatalogListingDetail,
  CatalogListings,
  FilterInput,
  ListingFilter,
  ListingQuery,
} from '../graphql/catalog-listings.type';

type MoneyPayload = { currency: string; value: string };

export interface CartItemPayload {
  id: string;
  catalogListingId: string | null;
  offeringVariantId: string;
  quantity: number;
  name: string;
  code: string;
  deliveringSiteId: string | null;
  unitPrice: MoneyPayload | null;
  lineTotal: MoneyPayload | null;
  isAvailable: boolean;
}

// The cart's lines shipping from one site, with the gateways that site takes payments through
export interface CartSitePayload {
  siteId: string;
  siteName: string;
  items: CartItemPayload[];
  subtotal: MoneyPayload;
  itemCount: number;
  gateways: string[];
}

// The party's cart with a sales organization through one channel, grouped by the site each line ships from
export interface CartPayload {
  currencyCode: string;
  selectedSiteId: string | null;
  sites: CartSitePayload[];
  unassignedItems: CartItemPayload[];
  subtotal: MoneyPayload;
  itemCount: number;
  checkout: { gateways: string[] };
  gatewayLogos: { gatewayCode: string; logoUrl: string | null }[];
}

interface PayableGateway {
  gatewayCode: string;
  paymentGatewayConfigId: string;
  logoUrl: string | null;
}

// What commerce reports for a shopper's cart
interface ShopperCartResponse {
  cart: {
    currencyCode: string;
    selectedSiteId: string | null;
    items: CartItemPayload[];
    subtotal: MoneyPayload;
    itemCount: number;
  };
  gateways?: { siteId: string; gateways: PayableGateway[] }[];
}

export interface StorefrontScope {
  // The sales organization the request runs as travels in its workspace; these name the channel and the shopper
  channelId: string;
  partyId?: string;
}

// What a storefront reads and holds for a sales organization selling through one channel: the catalog's listings and
// the shopper's cart. Every call runs in the sales-organization workspace the storefront signed its request for
@Injectable()
export class StorefrontGatewayService {
  private readonly logger = new Logger(StorefrontGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly ownerNames: OwnerNameService,
  ) {}

  // Adds a product to the shopper's cart
  async addCartItem(
    orgId: string,
    appId: string,
    partyId: string,
    input: { channelId: string; code: string; quantity: number },
  ): Promise<CartPayload> {
    this.logger.log(`so.carts.items.add — party: ${partyId}, code: ${input.code}`);
    await this.nats.send('commerce', 'so.carts.items.add', {
      partyId,
      distributionChannelId: input.channelId,
      code: input.code,
      quantity: input.quantity,
    });
    return this.findCart(orgId, appId, partyId, input.channelId);
  }

  // Sets a cart line to an exact quantity
  async updateCartItem(
    orgId: string,
    appId: string,
    partyId: string,
    input: { channelId: string; code: string; quantity: number },
  ): Promise<CartPayload> {
    this.logger.log(`so.carts.items.update — party: ${partyId}, code: ${input.code}`);
    await this.nats.send('commerce', 'so.carts.items.update', {
      partyId,
      distributionChannelId: input.channelId,
      code: input.code,
      quantity: input.quantity,
    });
    return this.findCart(orgId, appId, partyId, input.channelId);
  }

  // Sets the store the shopper buys from, or clears it
  async selectCartStore(
    orgId: string,
    appId: string,
    partyId: string,
    input: { channelId: string; siteId?: string },
  ): Promise<CartPayload> {
    this.logger.log(`so.carts.selectSite — party: ${partyId}, site: ${input.siteId}`);
    await this.nats.send('commerce', 'so.carts.selectSite', {
      partyId,
      distributionChannelId: input.channelId,
      ...(input.siteId ? { siteId: input.siteId } : {}),
    });
    return this.findCart(orgId, appId, partyId, input.channelId);
  }

  // Empties the shopper's cart, keeping it open
  async clearCart(orgId: string, appId: string, partyId: string, channelId: string): Promise<CartPayload> {
    this.logger.log(`so.carts.clear — party: ${partyId}`);
    await this.nats.send('commerce', 'so.carts.clear', { partyId, distributionChannelId: channelId });
    return this.findCart(orgId, appId, partyId, channelId);
  }

  // One page of what the channel's catalog offers, priced for the shopper when one is signed in
  async findListings(scope: StorefrontScope, query: ListingQuery): Promise<CatalogListings> {
    this.logger.log(`so.storefront.listings — channel: ${scope.channelId}`);
    const page = await this.nats.send<Omit<CatalogListings, 'filters' | 'channelId'>>(
      'commerce',
      'so.storefront.listings',
      {
        ...StorefrontGatewayService.scopeOf(scope),
        query: { ...query, filters: StorefrontGatewayService.selectionsOf(query.filters) },
      },
    );
    // `filters` is resolved lazily by its field resolver
    return { ...page, channelId: scope.channelId } as CatalogListings;
  }

  // One listing by code, with the variant options a product page switches on
  findListingByCode(scope: StorefrontScope, code: string): Promise<CatalogListingDetail | null> {
    this.logger.log(`so.storefront.listingByCode — code: ${code}`);
    return this.nats.send('commerce', 'so.storefront.listingByCode', {
      ...StorefrontGatewayService.scopeOf(scope),
      code,
    });
  }

  // Prices variants the caller already holds
  findListingsByCodes(scope: StorefrontScope, codes: string[], filters: FilterInput[]): Promise<CatalogListing[]> {
    this.logger.log(`so.storefront.listingsByCodes — codes: ${codes.length}`);
    return this.nats.send('commerce', 'so.storefront.listingsByCodes', {
      ...StorefrontGatewayService.scopeOf(scope),
      codes,
      filters: StorefrontGatewayService.selectionsOf(filters),
    });
  }

  // The filter rail of the channel's catalog
  findFilters(channelId: string): Promise<ListingFilter[]> {
    this.logger.log(`so.storefront.filters — channel: ${channelId}`);
    return this.nats.send('commerce', 'so.storefront.filters', { distributionChannelId: channelId });
  }

  // The shopper's cart grouped by the site each line ships from, with the gateways able to take one payment for it
  async findCart(orgId: string, appId: string, partyId: string, channelId: string): Promise<CartPayload> {
    this.logger.log(`so.carts.get — party: ${partyId}`);
    const { cart, gateways = [] } = await this.nats.send<ShopperCartResponse>('commerce', 'so.carts.get', {
      partyId,
      distributionChannelId: channelId,
      withGateways: true,
      appId,
    });

    const bySite = new Map<string, CartItemPayload[]>();
    const unassignedItems: CartItemPayload[] = [];
    for (const item of cart.items) {
      if (!item.deliveringSiteId) {
        unassignedItems.push(item);
        continue;
      }
      const items = bySite.get(item.deliveringSiteId);
      if (items) items.push(item);
      else bySite.set(item.deliveringSiteId, [item]);
    }

    const named = await this.ownerNames.withSiteNames(
      orgId,
      [...bySite.keys()].map((siteId) => ({ siteId })),
    );
    const gatewaysBySite = new Map(gateways.map((entry) => [entry.siteId, entry.gateways]));
    const currency = cart.currencyCode as CurrencyCode;
    const payable: PayableGateway[][] = [];
    const sites = named.map((site): CartSitePayload => {
      const items = bySite.get(site.siteId) ?? [];
      const available = items.filter((item) => item.isAvailable && item.lineTotal);
      const siteGateways = gatewaysBySite.get(site.siteId) ?? [];
      payable.push(siteGateways);
      const total = available.reduce(
        (sum, item) => sum + (item.lineTotal ? majorToMinor(item.lineTotal.value, currency) : 0n),
        0n,
      );
      return {
        siteId: site.siteId,
        siteName: site.siteName,
        items,
        subtotal: { currency: cart.currencyCode, value: minorToMajor(total, currency) },
        itemCount: available.reduce((count, item) => count + item.quantity, 0),
        gateways: siteGateways.map((gateway) => gateway.gatewayCode),
      };
    });

    return {
      currencyCode: cart.currencyCode,
      selectedSiteId: cart.selectedSiteId,
      sites,
      unassignedItems,
      subtotal: cart.subtotal,
      itemCount: cart.itemCount,
      checkout: { gateways: commonGateways(payable) },
      gatewayLogos: gatewayLogos(payable),
    };
  }

  // How many of each product the shopper holds in their cart — a count, no catalog, no price
  findCartQuantities(partyId: string, channelId: string): Promise<{ code: string; quantity: number }[]> {
    this.logger.log(`so.carts.quantities — party: ${partyId}`);
    return this.nats.send('commerce', 'so.carts.quantities', { partyId, distributionChannelId: channelId });
  }

  // Removes a line from the shopper's cart
  async removeCartItem(
    orgId: string,
    appId: string,
    partyId: string,
    input: { channelId: string; code: string },
  ): Promise<CartPayload> {
    this.logger.log(`so.carts.items.remove — party: ${partyId}, code: ${input.code}`);
    await this.nats.send('commerce', 'so.carts.items.remove', {
      partyId,
      distributionChannelId: input.channelId,
      code: input.code,
    });
    return this.findCart(orgId, appId, partyId, input.channelId);
  }

  // The shopper's picks as commerce takes them: yes or no is the value key true or false
  private static selectionsOf(filters: FilterInput[] | undefined) {
    return (filters ?? []).map(({ is, values, ...range }) => ({
      ...range,
      ...(is === undefined ? {} : { values: [String(is)] }),
      ...(values === undefined ? {} : { values }),
    }));
  }

  private static scopeOf(scope: StorefrontScope) {
    return { distributionChannelId: scope.channelId, ...(scope.partyId ? { partyId: scope.partyId } : {}) };
  }
}

// Each gateway code the cart can pay through, once, with its catalog logo
function gatewayLogos(sites: PayableGateway[][]): { gatewayCode: string; logoUrl: string | null }[] {
  const logos = new Map<string, string | null>();
  for (const gateway of sites.flat()) {
    if (!logos.get(gateway.gatewayCode)) logos.set(gateway.gatewayCode, gateway.logoUrl);
  }
  return [...logos].map(([gatewayCode, logoUrl]) => ({ gatewayCode, logoUrl }));
}

// The gateway codes every site accepts through the same gateway account — the ones a single payment can be split
// from. A site accepts each code at most once, so no code repeats
function commonGateways(sites: PayableGateway[][]): string[] {
  const [first, ...rest] = sites;
  if (!first) return [];
  return first
    .filter((gateway) =>
      rest.every((site) =>
        site.some(
          (other) =>
            other.gatewayCode === gateway.gatewayCode &&
            other.paymentGatewayConfigId === gateway.paymentGatewayConfigId,
        ),
      ),
    )
    .map((gateway) => gateway.gatewayCode);
}
