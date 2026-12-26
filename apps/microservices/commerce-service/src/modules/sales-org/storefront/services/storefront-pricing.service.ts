import type { CartItemRow, CartLinePrice, CartLineRow } from '@domain/carts/dto/entity/cart.dto';
import {
  CatalogPricingDomainService,
  type PricedListing,
  type PricingLine,
  type PricingSiteLocation,
} from '@domain/catalogs/services/catalog-pricing.service';
import { CatalogsDomainService } from '@domain/catalogs/services/catalogs.service';
import type { WishlistItemRow, WishlistLineRow } from '@domain/wishlist/dto/entity/wishlist.dto';
import { Injectable } from '@nestjs/common';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import type { Cart, Catalog } from '@/db/schema';

// Prices what a shopper holds from the catalog their sales organization sells from through a channel
@Injectable()
export class StorefrontPricingService {
  constructor(
    private readonly catalogs: CatalogsDomainService,
    private readonly pricing: CatalogPricingDomainService,
  ) {}

  // The catalog a sales organization sells from through one channel
  catalogFor(salesOrganizationId: string, distributionChannelId: string): Promise<Catalog> {
    return this.catalogs.requireForChannel(salesOrganizationId, distributionChannelId);
  }

  // What a catalog says today about the given variants for one buyer, each priced for the quantity held
  async listingsFor(
    catalog: Catalog,
    buyer: { partyId: string; siteId: string | null },
    lines: PricingLine[],
    sites: NatsSiteContext[],
  ): Promise<Map<string, PricedListing>> {
    const prices = await this.pricing.priceVariants({
      catalogId: catalog.id,
      partyId: buyer.partyId,
      siteId: buyer.siteId,
      onDate: StorefrontPricingService.todayAt(sites),
      lines,
      siteLocations: StorefrontPricingService.locationsOf(sites),
    });
    return prices.listings;
  }

  // A cart's lines with what the catalog says about each
  async priceCartLines(
    catalog: Catalog,
    cart: Pick<Cart, 'partyId' | 'selectedSiteId'>,
    lines: CartLineRow[],
    sites: NatsSiteContext[],
  ): Promise<CartItemRow[]> {
    const listings = await this.listingsFor(
      catalog,
      { partyId: cart.partyId, siteId: cart.selectedSiteId },
      lines.map((line) => ({ code: line.code, quantity: line.quantity })),
      sites,
    );
    return lines.map((line) => ({ ...line, price: StorefrontPricingService.cartPrice(listings.get(line.code)) }));
  }

  // A shopper's saved products with what the catalog says about each
  async priceWishlistLines(
    catalog: Catalog,
    partyId: string,
    lines: WishlistLineRow[],
    sites: NatsSiteContext[],
  ): Promise<WishlistItemRow[]> {
    const listings = await this.listingsFor(
      catalog,
      { partyId, siteId: null },
      lines.map((line) => ({ code: line.code, quantity: 1 })),
      sites,
    );
    return lines.map((line) => {
      const listing = listings.get(line.code);
      return {
        ...line,
        price: listing
          ? {
              listed: true,
              catalogListingId: listing.listingId,
              isSellable: listing.isSellable,
              unitPrice: listing.price.priced ? listing.price.unitPrice : null,
              currencyCode: catalog.currencyCode,
            }
          : { listed: false },
      };
    });
  }

  // The site a line ships from: the store the shopper chose, else the listing's own, else the only delivering site
  static deliveringSiteOf(
    selectedSiteId: string | null,
    listing: PricedListing | undefined,
    sites: NatsSiteContext[],
  ): string | null {
    if (selectedSiteId) return selectedSiteId;
    if (listing?.deliveringSiteId) return listing.deliveringSiteId;
    return sites.length === 1 ? sites[0].siteId : null;
  }

  private static cartPrice(listing: PricedListing | undefined): CartLinePrice {
    if (!listing) return { listed: false };
    return {
      listed: true,
      catalogListingId: listing.listingId,
      isSellable: listing.isSellable,
      amounts: listing.price.priced
        ? { unitPrice: listing.price.unitPrice, lineValue: listing.price.grossValue }
        : null,
    };
  }

  // Where each delivering site is, for the taxes that depend on it. The site context carries no country or region yet,
  // so no site is located and a tax record keyed by where a line ships from or to finds nothing
  static locationsOf(_sites: NatsSiteContext[]): PricingSiteLocation[] {
    return [];
  }

  // Today's date where the sales organization's first delivering site is, which is the day its prices are valid for
  static todayAt(sites: NatsSiteContext[]): string {
    const timeZone = sites.length > 0 ? sites[0].timezone : 'UTC';
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
      new Date(),
    );
  }
}
