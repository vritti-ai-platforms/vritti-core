import { CartsDomainService } from '@domain/carts/services/carts.service';
import type {
  CheckoutSiteDto,
  StartShopperCheckoutDto,
} from '@domain/checkouts/dto/request/shopper-checkout-request.dto';
import type { CheckoutCartLine } from '@domain/checkouts/services/checkouts.service';
import { Injectable } from '@nestjs/common';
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
      currencyCode: catalog.currencyCode,
      timezone: site.timezone,
      registrationId: site.registrationId,
    }));
    const priced = await this.pricing.priceCartLines(catalog, cart, await this.carts.findLines(cart.id), sites);
    const lines = priced
      .filter((row) => !siteId || row.deliveringSiteId === siteId)
      .map((row) => CheckoutCartService.lineOf(row, dto.sites));
    return { currencyCode: catalog.currencyCode, lines };
  }

  // The sites the cart's buyable lines ship from
  async findSiteIds(dto: StartShopperCheckoutDto): Promise<string[]> {
    const { lines } = await this.findForCheckout(dto);
    return [...new Set(lines.flatMap((line) => (line.siteId ? [line.siteId] : [])))];
  }

  // A line at its delivering site; one whose site no longer delivers here reads as having none, so it cannot be bought
  private static lineOf(row: CheckoutCartLine['row'], sites: CheckoutSiteDto[]): CheckoutCartLine {
    const site = sites.find((candidate) => candidate.siteId === row.deliveringSiteId);
    if (!site) return { siteId: '', legalEntityId: '', row: { ...row, deliveringSiteId: null } };
    return { siteId: site.siteId, legalEntityId: site.legalEntityId, row };
  }
}
