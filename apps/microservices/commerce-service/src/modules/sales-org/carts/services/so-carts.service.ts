import { CartDto, CartItemDto, StaffCartItemDto } from '@domain/carts/dto/entity/cart.dto';
import type { GetCartDto } from '@domain/carts/dto/request/cart-request.dto';
import type { CartScope } from '@domain/carts/repositories/carts.repository';
import { CartsDomainService } from '@domain/carts/services/carts.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import type { NatsHeaders, NatsSiteContext } from '@vritti/platform/tenancy';
import type { PayableGateway } from '@/common/clients/payments.types';
import { PaymentsClientService } from '@/common/clients/payments-client.service';
import type { Cart } from '@/db/schema';
import { StorefrontPricingService } from '../../storefront/services/storefront-pricing.service';

export interface SiteGateways {
  siteId: string;
  gateways: PayableGateway[];
}

export interface ShopperCart {
  cart: CartDto;
  // The gateways each delivering site of the cart takes payment through, when asked for
  gateways?: SiteGateways[];
}

const APP_CHANNEL = 'APP';

// A shopper's cart with a sales organization through one channel, priced from that channel's catalog
@Injectable()
export class SoCartsService {
  private readonly logger = new Logger(SoCartsService.name);

  constructor(
    private readonly carts: CartsDomainService,
    private readonly pricing: StorefrontPricingService,
    private readonly payments: PaymentsClientService,
  ) {}

  // Adds a product to the shopper's cart, shipping from the store they chose or the listing's delivering site
  async addItem(
    scope: CartScope,
    partyId: string,
    line: { code: string; quantity: number },
    sites: NatsSiteContext[],
  ): Promise<CartDto> {
    const catalog = await this.pricing.catalogFor(scope.salesOrganizationId, scope.distributionChannelId);
    const existing = await this.carts.findCart(scope, partyId);
    const selectedSiteId = existing ? existing.selectedSiteId : null;
    const listings = await this.pricing.listingsFor(catalog, { partyId, siteId: selectedSiteId }, [line], sites);
    const listing = listings.get(line.code);
    if (!listing || !listing.isSellable) {
      throw new BadRequestException({
        label: 'Not On Sale',
        detail: 'This item is not sold here right now.',
      });
    }

    const cart = await this.carts.addItem(scope, partyId, {
      ...line,
      deliveringSiteId: StorefrontPricingService.deliveringSiteOf(selectedSiteId, listing, sites),
    });
    return this.priced(cart, sites);
  }

  async updateItem(
    scope: CartScope,
    partyId: string,
    line: { code: string; quantity: number },
    sites: NatsSiteContext[],
  ): Promise<CartDto> {
    return this.priced(await this.carts.updateItem(scope, partyId, line.code, line.quantity), sites);
  }

  // Sets the store the shopper buys from, or clears it, and moves every line to the site it then ships from
  async selectSite(
    scope: CartScope,
    partyId: string,
    siteId: string | undefined,
    sites: NatsSiteContext[],
  ): Promise<CartDto> {
    if (siteId && !sites.some((site) => site.siteId === siteId)) {
      throw new BadRequestException({
        label: 'Not A Delivering Site',
        detail: 'This store does not deliver for this shop.',
        errors: [{ field: 'siteId', message: 'Pick a store of this shop' }],
      });
    }
    const { cart } = await this.carts.open(scope, partyId);
    const selectedSiteId = siteId ?? null;
    const catalog = await this.pricing.catalogFor(scope.salesOrganizationId, scope.distributionChannelId);
    const lines = await this.carts.findLines(cart.id);
    const listings = await this.pricing.listingsFor(
      catalog,
      { partyId, siteId: selectedSiteId },
      lines.map((line) => ({ code: line.code, quantity: line.quantity })),
      sites,
    );
    await this.carts.setSelectedSite(
      cart,
      selectedSiteId,
      lines.map((line) => ({
        code: line.code,
        deliveringSiteId: StorefrontPricingService.deliveringSiteOf(selectedSiteId, listings.get(line.code), sites),
      })),
    );
    return this.priced({ ...cart, selectedSiteId }, sites);
  }

  // The shopper's cart, or an empty one; never opens a cart
  async find(scope: CartScope, dto: GetCartDto, sites: NatsSiteContext[], headers: NatsHeaders): Promise<ShopperCart> {
    const catalog = await this.pricing.catalogFor(scope.salesOrganizationId, scope.distributionChannelId);
    const existing = await this.carts.findCart(scope, dto.partyId);
    if (!existing) return { cart: CartDto.from(catalog.currencyCode, null, []) };

    const cart = await this.priced(existing, sites);
    if (!dto.withGateways) return { cart };
    return { cart, gateways: await this.gatewaysFor(cart, sites, dto.appId, headers) };
  }

  // One cart's priced lines, for a staff view
  async findItemsById(cartId: string, sites: NatsSiteContext[]): Promise<CartDto> {
    return this.priced(await this.carts.requireCartById(cartId), sites);
  }

  // One page of a cart's priced lines, for the staff data table
  async findItemsForTable(
    cartId: string,
    state: TableState,
    sites: NatsSiteContext[],
  ): Promise<{ result: CartItemDto[]; count: number }> {
    const cart = await this.carts.requireCartById(cartId);
    const catalog = await this.pricing.catalogFor(cart.salesOrganizationId, cart.distributionChannelId);
    const { result, count } = await this.carts.findLinesForTable(cartId, state);
    const priced = await this.pricing.priceCartLines(catalog, cart, result, sites);
    return { result: priced.map((row) => CartItemDto.from(row, catalog.currencyCode)), count };
  }

  // Every cart line a person holds with this sales organization, across its channels
  async findAllForParty(partyId: string, sites: NatsSiteContext[]): Promise<StaffCartItemDto[]> {
    const carts = await this.carts.findCartsOfParty(partyId);
    const items: StaffCartItemDto[] = [];
    for (const cart of carts) {
      const catalog = await this.pricing.catalogFor(cart.salesOrganizationId, cart.distributionChannelId);
      const lines = await this.pricing.priceCartLines(catalog, cart, await this.carts.findLines(cart.id), sites);
      items.push(...lines.map((line) => StaffCartItemDto.fromStaffRow(line, cart, catalog.currencyCode)));
    }
    return items;
  }

  async removeItem(scope: CartScope, partyId: string, code: string, sites: NatsSiteContext[]): Promise<CartDto> {
    return this.priced(await this.carts.removeItem(scope, partyId, code), sites);
  }

  // Adds a line to a cart on a shopper's behalf
  async addItemToCart(
    cartId: string,
    line: { offeringVariantId: string; quantity: number },
    sites: NatsSiteContext[],
  ): Promise<CartDto> {
    const cart = await this.carts.requireCartById(cartId);
    // The listing is unknown until the line exists, so it starts at the chosen store or the only delivering site
    await this.carts.addItemToCart(cartId, {
      ...line,
      deliveringSiteId: StorefrontPricingService.deliveringSiteOf(cart.selectedSiteId, undefined, sites),
    });
    await this.refreshDeliveringSites(cart, sites);
    return this.priced(cart, sites);
  }

  async updateItemInCart(
    cartId: string,
    line: { offeringVariantId: string; quantity: number },
    sites: NatsSiteContext[],
  ): Promise<CartDto> {
    return this.priced(await this.carts.updateItemInCart(cartId, line.offeringVariantId, line.quantity), sites);
  }

  async removeItemFromCart(cartId: string, offeringVariantId: string, sites: NatsSiteContext[]): Promise<CartDto> {
    return this.priced(await this.carts.removeItemFromCart(cartId, offeringVariantId), sites);
  }

  // A cart's lines priced from its channel's catalog
  private async priced(cart: Cart, sites: NatsSiteContext[]): Promise<CartDto> {
    const catalog = await this.pricing.catalogFor(cart.salesOrganizationId, cart.distributionChannelId);
    const lines = await this.pricing.priceCartLines(catalog, cart, await this.carts.findLines(cart.id), sites);
    return CartDto.from(catalog.currencyCode, cart.selectedSiteId, lines);
  }

  // Gives every line with no delivering site the one its listing or the cart's store names
  private async refreshDeliveringSites(cart: Cart, sites: NatsSiteContext[]): Promise<void> {
    const lines = (await this.carts.findLines(cart.id)).filter((line) => line.deliveringSiteId === null);
    if (lines.length === 0) return;
    const catalog = await this.pricing.catalogFor(cart.salesOrganizationId, cart.distributionChannelId);
    const listings = await this.pricing.listingsFor(
      catalog,
      { partyId: cart.partyId, siteId: cart.selectedSiteId },
      lines.map((line) => ({ code: line.code, quantity: line.quantity })),
      sites,
    );
    await this.carts.setDeliveringSites(
      cart.id,
      lines.map((line) => ({
        code: line.code,
        deliveringSiteId: StorefrontPricingService.deliveringSiteOf(
          cart.selectedSiteId,
          listings.get(line.code),
          sites,
        ),
      })),
    );
  }

  // The gateways each delivering site of a cart takes payment through; none when payments cannot answer
  private async gatewaysFor(
    cart: CartDto,
    sites: NatsSiteContext[],
    appId: string | undefined,
    headers: NatsHeaders,
  ): Promise<SiteGateways[]> {
    const delivering = new Set(cart.items.flatMap((item) => (item.deliveringSiteId ? [item.deliveringSiteId] : [])));
    const contexts = sites.filter((site) => delivering.has(site.siteId));
    if (contexts.length === 0) return [];

    this.logger.log(`payments.payoutChannels.findPayableGateways — ${contexts.length} site(s)`);
    // A storefront cart must still read when payments is down, so its sites then show no gateways
    const gateways = await this.payments
      .send<PayableGateway[][]>('payments.payoutChannels.findPayableGateways', headers, {
        contexts: contexts.map((site) => ({
          legalEntityId: site.legalEntityId,
          siteId: site.siteId,
          ...(appId ? { appId } : {}),
          channel: APP_CHANNEL,
        })),
      })
      .catch((error: unknown): PayableGateway[][] => {
        const reason = error instanceof Error ? error.message : 'unknown error';
        this.logger.warn(`payments.payoutChannels.findPayableGateways gave no gateways :: ${reason}`);
        return [];
      });
    return contexts.map((site, index) => ({ siteId: site.siteId, gateways: gateways[index] ?? [] }));
  }
}
