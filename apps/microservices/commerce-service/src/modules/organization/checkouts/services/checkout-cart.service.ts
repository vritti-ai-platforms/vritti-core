import { CartsDomainService } from '@domain/carts/services/carts.service';
import type {
  CheckoutSiteDto,
  StartShopperCheckoutDto,
} from '@domain/checkouts/dto/request/shopper-checkout-request.dto';
import type { CheckoutCartLine } from '@domain/checkouts/services/checkouts.service';
import { ExchangeRatesDomainService } from '@domain/exchange-rates/services/exchange-rates.service';
import { Injectable } from '@nestjs/common';
import { formatISO } from 'date-fns';
import { ExchangeRateUsageValues, type ExchangeRatio, UNIT_EXCHANGE_RATIO } from '@/db/schema';
import { StorefrontPricingService } from '../../../sales-org/storefront/services/storefront-pricing.service';

export interface CheckoutCart {
  currencyCode: string;
  lines: CheckoutCartLine[];
}

// Reads the shopper's cart as a checkout freezes it: priced from the channel's catalog, each line at the site it
// ships from
@Injectable()
export class CheckoutCartService {
  constructor(
    private readonly carts: CartsDomainService,
    private readonly pricing: StorefrontPricingService,
    private readonly exchangeRates: ExchangeRatesDomainService,
  ) {}

  // The cart's priced lines, narrowed to one store when the shopper checks out a single store
  async findForCheckout(dto: StartShopperCheckoutDto, siteId?: string): Promise<CheckoutCart> {
    const catalog = await this.pricing.catalogFor(dto.salesOrganizationId, dto.distributionChannelId);
    await this.pricing.assertSoldTo(catalog, dto.partyId);
    const cart = await this.carts.findCart(dto, dto.partyId);
    if (!cart) return { currencyCode: catalog.currencyCode, lines: [] };

    const sites = dto.sites.map((site) => ({
      siteId: site.siteId,
      legalEntityId: site.legalEntityId,
      currencyCode: site.currencyCode,
      timezone: site.timezone,
      registrationId: site.registrationId,
    }));
    const priced = (
      await this.pricing.priceCartLines(catalog, cart, await this.carts.findLines(cart.id), sites)
    ).filter((row) => !siteId || row.deliveringSiteId === siteId);
    // An order keeps what the catalog's currency is worth in its store's own, by the sales rate on the day
    const today = formatISO(new Date(), { representation: 'date' });
    const rates = new Map<string, ExchangeRatio>();
    for (const site of dto.sites) {
      if (!priced.some((row) => row.deliveringSiteId === site.siteId)) continue;
      rates.set(
        site.siteId,
        await this.exchangeRates.requireRatio(
          ExchangeRateUsageValues.SALES,
          catalog.currencyCode,
          site.currencyCode,
          today,
        ),
      );
    }
    const lines = priced.map((row) => CheckoutCartService.lineOf(row, dto.sites, rates));
    return { currencyCode: catalog.currencyCode, lines };
  }

  // The sites the cart's buyable lines ship from
  async findSiteIds(dto: StartShopperCheckoutDto): Promise<string[]> {
    const { lines } = await this.findForCheckout(dto);
    return [...new Set(lines.flatMap((line) => (line.siteId ? [line.siteId] : [])))];
  }

  // A line at its delivering site; one whose site no longer delivers here reads as having none, so it cannot be bought
  private static lineOf(
    row: CheckoutCartLine['row'],
    sites: CheckoutSiteDto[],
    rates: Map<string, ExchangeRatio>,
  ): CheckoutCartLine {
    const site = sites.find((candidate) => candidate.siteId === row.deliveringSiteId);
    const exchangeRate = site ? rates.get(site.siteId) : undefined;
    if (!site || !exchangeRate) {
      return {
        siteId: '',
        legalEntityId: '',
        exchangeRate: UNIT_EXCHANGE_RATIO,
        row: { ...row, deliveringSiteId: null },
      };
    }
    return { siteId: site.siteId, legalEntityId: site.legalEntityId, exchangeRate, row };
  }
}
