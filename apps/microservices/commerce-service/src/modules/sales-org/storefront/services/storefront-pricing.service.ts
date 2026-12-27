import type { CartItemRow, CartLinePrice, CartLineRow } from '@domain/carts/dto/entity/cart.dto';
import { type EngineTaxRate, freezeStep } from '@domain/catalogs/pricing/price-engine';
import {
  CatalogPricingDomainService,
  type PricedListing,
  type PricingCostSource,
  type PricingLine,
  type PricingTaxSource,
} from '@domain/catalogs/services/catalog-pricing.service';
import type { StorefrontBuyer } from '@domain/catalogs/services/catalog-storefront.service';
import { CatalogsDomainService } from '@domain/catalogs/services/catalogs.service';
import { CustomersDomainService } from '@domain/customers/services/customers.service';
import { ExchangeRatesDomainService } from '@domain/exchange-rates/services/exchange-rates.service';
import { ItemValuationDomainService } from '@domain/inventory-item-sites/services/item-valuation.service';
import { PartiesDomainService } from '@domain/parties/services/parties.service';
import { SiteWorkspacesDomainService } from '@domain/site-workspaces/services/site-workspaces.service';
import type { TaxRateOption } from '@domain/tax-groups/resolution/tax-rule-book';
import { TaxResolutionDomainService } from '@domain/tax-groups/services/tax-resolution.service';
import type { WishlistItemRow, WishlistLineRow } from '@domain/wishlist/dto/entity/wishlist.dto';
import { Injectable } from '@nestjs/common';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import type { NatsSiteContext } from '@vritti/platform/tenancy';
import { formatISO } from 'date-fns';
import {
  type Cart,
  type Catalog,
  CustomerTaxLiabilityValues,
  convertMinorAt,
  ExchangeRateUsageValues,
  TaxBaseValues,
  TaxCalculationValues,
  TaxTreatmentValues,
  UNIT_EXCHANGE_RATIO,
} from '@/db/schema';
import type { StorefrontScopeDto } from '../dto/storefront-request.dto';

// Prices what a shopper holds from the catalog their sales organization sells from through a channel
@Injectable()
export class StorefrontPricingService {
  constructor(
    private readonly catalogs: CatalogsDomainService,
    private readonly pricing: CatalogPricingDomainService,
    private readonly parties: PartiesDomainService,
    private readonly taxResolution: TaxResolutionDomainService,
    private readonly customers: CustomersDomainService,
    private readonly valuation: ItemValuationDomainService,
    private readonly siteWorkspaces: SiteWorkspacesDomainService,
    private readonly exchangeRates: ExchangeRatesDomainService,
  ) {}

  // The catalog a sales organization sells from through one channel
  catalogFor(salesOrganizationId: string, distributionChannelId: string): Promise<Catalog> {
    return this.catalogs.requireForChannel(salesOrganizationId, distributionChannelId);
  }

  // Who a storefront read is priced for: the shopper and the store they chose when known, on today's date at the
  // delivering sites
  buyerFor(catalog: Catalog, scope: StorefrontScopeDto, sites: NatsSiteContext[]): StorefrontBuyer {
    const onDate = StorefrontPricingService.todayAt(sites);
    return {
      partyId: scope.partyId ?? null,
      siteId: scope.siteId ?? null,
      onDate,
      taxes: this.taxesFor(catalog, sites, onDate, scope.partyId ?? null),
      costs: this.costsFor(catalog, sites),
    };
  }

  // Refuses a buyer the catalog's sales organization has stopped selling to through its channel
  async assertSoldTo(catalog: Catalog, partyId: string): Promise<void> {
    const customer = await this.customers.findForChannel(
      catalog.salesOrganizationId,
      catalog.distributionChannelId,
      partyId,
    );
    if (customer?.isBlocked) {
      throw new ConflictException({
        label: 'Customer Blocked',
        detail: 'This customer is not being sold to at the moment.',
      });
    }
  }

  // What a catalog says today about the given variants for one buyer, each priced for the quantity held
  async listingsFor(
    catalog: Catalog,
    buyer: { partyId: string; siteId: string | null },
    lines: PricingLine[],
    sites: NatsSiteContext[],
  ): Promise<Map<string, PricedListing>> {
    const onDate = StorefrontPricingService.todayAt(sites);
    const prices = await this.pricing.priceVariants({
      catalogId: catalog.id,
      partyId: buyer.partyId,
      siteId: buyer.siteId,
      onDate,
      lines,
      taxes: this.taxesFor(catalog, sites, onDate, buyer.partyId),
      costs: this.costsFor(catalog, sites),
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
        ? {
            unitPrice: listing.price.unitPrice,
            lineValue: listing.price.grossValue,
            taxValue: listing.price.taxValue,
            steps: listing.price.steps.map(freezeStep),
          }
        : null,
    };
  }

  // The organization's tax rules for a pricing run: each delivering site is placed by its tax registration, the rules
  // of the countries they are in are read once, and every line is then taxed from them. A line is supplied where it
  // ships from, as a sale over the counter is. A buyer the sales organization holds as tax exempt is taxed at nothing
  taxesFor(catalog: Catalog, sites: NatsSiteContext[], onDate: string, partyId: string | null): PricingTaxSource {
    return async () => {
      const customer = partyId
        ? await this.customers.findForChannel(catalog.salesOrganizationId, catalog.distributionChannelId, partyId)
        : undefined;
      if (customer?.taxLiability === CustomerTaxLiabilityValues.EXEMPT) {
        return () => [{ maxUnitPrice: null, components: [] }];
      }
      const registrationIds = StorefrontPricingService.registrationIdsOf(sites);
      const places = await this.parties.findRegistrationPlaces([...new Set(registrationIds.values())]);
      const countryCodes = [...new Set(places.map((place) => place.countryCode))];
      const rules = new Map(
        await Promise.all(
          countryCodes.map(
            async (countryCode) =>
              [countryCode, await this.taxResolution.loadRules({ countryCode, taxDate: onDate })] as const,
          ),
        ),
      );
      const onlySiteId = sites.length === 1 ? sites[0].siteId : null;

      return ({ taxClassId, shipsFromSiteId }) => {
        const siteId = shipsFromSiteId === null ? onlySiteId : shipsFromSiteId;
        const registrationId = siteId === null ? undefined : registrationIds.get(siteId);
        const place = places.find((candidate) => candidate.id === registrationId);
        const countryRules = place ? rules.get(place.countryCode) : undefined;
        if (!place || !countryRules) return [];
        return StorefrontPricingService.engineRates(
          countryRules.optionsFor({
            taxClassId,
            currencyCode: catalog.currencyCode,
            originJurisdictionId: place.jurisdictionId,
            placeOfSupplyJurisdictionId: place.jurisdictionId,
          }),
        );
      };
    };
  }

  // What each delivering site values its stock at, read at each site in turn, in the catalog's currency. A site that
  // keeps its books in another currency is converted at the organization's sales rate on the day, and gives no cost
  // when there is none
  costsFor(catalog: Catalog, sites: NatsSiteContext[]): PricingCostSource {
    return async (stock) => {
      const values = new Map<string, bigint>();
      const today = formatISO(new Date(), { representation: 'date' });
      for (const site of sites) {
        const inventoryItemIds = stock.flatMap((held) => (held.siteId === site.siteId ? [held.inventoryItemId] : []));
        if (inventoryItemIds.length === 0) continue;
        const ratio =
          site.currencyCode === catalog.currencyCode
            ? UNIT_EXCHANGE_RATIO
            : await this.exchangeRates.findRatio(
                ExchangeRateUsageValues.SALES,
                site.currencyCode,
                catalog.currencyCode,
                today,
              );
        if (!ratio) continue;
        const prices = await this.siteWorkspaces.runAtSite(site, () =>
          this.valuation.findPrices(site.siteId, inventoryItemIds),
        );
        for (const [inventoryItemId, price] of prices) {
          values.set(
            `${site.siteId}:${inventoryItemId}`,
            convertMinorAt(price, site.currencyCode, catalog.currencyCode, ratio),
          );
        }
      }
      return ({ inventoryItemId, siteId }) => values.get(`${siteId}:${inventoryItemId}`);
    };
  }

  // The tax registration each delivering site sells under, by site; a site without one is left out
  private static registrationIdsOf(sites: NatsSiteContext[]): Map<string, string> {
    return new Map(sites.flatMap((site) => (site.registrationId ? [[site.siteId, site.registrationId] as const] : [])));
  }

  // The tax groups a line can fall under as the price engine reads them. A line is left untaxed, so a required tax
  // stops it, when any of them is taxable without a rate in force or holds a rate that is not a percent of the price
  private static engineRates(options: TaxRateOption[]): EngineTaxRate[] {
    const rates: EngineTaxRate[] = [];
    for (const option of options) {
      if (option.rates.length === 0 && option.treatment === TaxTreatmentValues.TAXABLE) return [];
      const components: EngineTaxRate['components'] = [];
      for (const row of option.rates) {
        if (row.calculation !== TaxCalculationValues.PERCENT || row.base !== TaxBaseValues.PRICE) return [];
        if (row.rate === null) return [];
        components.push({ taxComponentId: row.taxComponentId, name: row.componentName, percent: row.rate });
      }
      rates.push({ maxUnitPrice: option.maxUnitPrice, components });
    }
    return rates;
  }

  // Today's date where the sales organization's first delivering site is, which is the day its prices are valid for
  static todayAt(sites: NatsSiteContext[]): string {
    const timeZone = sites.length > 0 ? sites[0].timezone : 'UTC';
    return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
      new Date(),
    );
  }
}
