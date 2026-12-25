import type { AddCartLineDto, OpenCartDto } from '@commerce/carts/dto/request/cart.dto';
import type { CartCountsResponseDto } from '@commerce/carts/dto/response/cart-counts-response.dto';
import type {
  CartLineResponseDto,
  CartLinesResponseDto,
  CartLineTableResponseDto,
} from '@commerce/carts/dto/response/cart-line-response.dto';
import type { CartCreateResponseDto, CartResponseDto } from '@commerce/carts/dto/response/cart-response.dto';
import type { CartTableResponseDto } from '@commerce/carts/dto/response/cart-table-response.dto';
import { SalesOrganizationDomainService } from '@domain/sales-organization/services/sales-organization.service';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { BadRequestException } from '@vritti/api-sdk/exceptions';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OwnerNameService } from '@/owner-names/owner-name.service';

type CartRow = Omit<CartResponseDto, 'distributionChannelName' | 'selectedSiteName'>;
type LineRow = Omit<CartLineResponseDto, 'deliveringSiteName'>;
type LinesRow = Omit<CartLinesResponseDto, 'items'> & { items: LineRow[] };

// The carts customers hold with a sales organization, one per channel, as its staff see and change them. Every call
// runs in the sales-organization workspace
@Injectable()
export class SoCartsGatewayService {
  private readonly logger = new Logger(SoCartsGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
    private readonly salesOrganizations: SalesOrganizationDomainService,
    private readonly ownerNames: OwnerNameService,
  ) {}

  // Opens a customer's cart in one of the sales organization's channels, or hands back the one they already have
  async create(salesOrganizationId: string, dto: OpenCartDto): Promise<CreateResponseDto<CartCreateResponseDto>> {
    const channels = await this.salesOrganizations.listChannels(salesOrganizationId);
    if (!channels.some((channel) => channel.distributionChannelId === dto.distributionChannelId)) {
      throw new BadRequestException({
        label: 'Channel Not Sold Through',
        detail: 'Pick a channel this sales organization sells through.',
        errors: [{ field: 'distributionChannelId', message: 'Not a channel of this sales organization' }],
      });
    }
    this.logger.log(`so.carts.create — party: ${dto.partyId}, channel: ${dto.distributionChannelId}`);
    return this.nats.send('commerce', 'so.carts.create', dto);
  }

  // Adds a product to a cart
  async addItem(orgId: string, cartId: string, dto: AddCartLineDto): Promise<CartLinesResponseDto> {
    this.logger.log(`so.carts.items.addForCart — cart: ${cartId}, variant: ${dto.offeringVariantId}`);
    const cart = await this.nats.send<LinesRow>('commerce', 'so.carts.items.addForCart', { cartId, ...dto });
    return this.withLineSiteNames(orgId, cart);
  }

  // Sets how many of a product a cart holds
  async updateItem(
    orgId: string,
    cartId: string,
    offeringVariantId: string,
    quantity: number,
  ): Promise<CartLinesResponseDto> {
    this.logger.log(`so.carts.items.updateForCart — cart: ${cartId}, variant: ${offeringVariantId}`);
    const cart = await this.nats.send<LinesRow>('commerce', 'so.carts.items.updateForCart', {
      cartId,
      offeringVariantId,
      quantity,
    });
    return this.withLineSiteNames(orgId, cart);
  }

  // Returns a cart with the names of its channel and chosen store
  async findById(orgId: string, salesOrganizationId: string, id: string): Promise<CartResponseDto> {
    this.logger.log(`so.carts.findById — id: ${id}`);
    const cart = await this.nats.send<CartRow>('commerce', 'so.carts.findById', { id });
    const [named] = await this.withCartNames(orgId, salesOrganizationId, [cart]);
    return named;
  }

  // Returns the sales organization's carts, merged with the caller's saved view state
  async findForTable(orgId: string, salesOrganizationId: string, userId: string): Promise<CartTableResponseDto> {
    this.logger.log('so.carts.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-so-carts');
    const { result, count } = await this.nats.send<{ result: CartRow[]; count: number }>(
      'commerce',
      'so.carts.table',
      state,
    );
    return { result: await this.withCartNames(orgId, salesOrganizationId, result), count, state, activeViewId };
  }

  // Returns one page of a cart's lines, priced from its channel's catalog
  async findItemsForTable(orgId: string, userId: string, cartId: string): Promise<CartLineTableResponseDto> {
    this.logger.log(`so.carts.items.table — cart: ${cartId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-so-cart-${cartId}-items`,
    );
    const { result, count } = await this.nats.send<{ result: LineRow[]; count: number }>(
      'commerce',
      'so.carts.items.table',
      { cartId, ...state },
    );
    return { result: await this.withSiteNames(orgId, result), count, state, activeViewId };
  }

  // Counts a cart's lines, for its Items tab
  findCounts(id: string): Promise<CartCountsResponseDto> {
    this.logger.log(`so.carts.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'so.carts.findCounts', { id });
  }

  // Returns a cart's lines and subtotal, priced from its channel's catalog
  async findItems(orgId: string, id: string): Promise<CartLinesResponseDto> {
    this.logger.log(`so.carts.findItemsById — id: ${id}`);
    const cart = await this.nats.send<LinesRow>('commerce', 'so.carts.findItemsById', { id });
    return this.withLineSiteNames(orgId, cart);
  }

  // Closes a cart with its lines
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`so.carts.delete — id: ${id}`);
    return this.nats.send('commerce', 'so.carts.delete', { id });
  }

  // Takes a product out of a cart
  async removeItem(orgId: string, cartId: string, offeringVariantId: string): Promise<CartLinesResponseDto> {
    this.logger.log(`so.carts.items.removeForCart — cart: ${cartId}, variant: ${offeringVariantId}`);
    const cart = await this.nats.send<LinesRow>('commerce', 'so.carts.items.removeForCart', {
      cartId,
      offeringVariantId,
    });
    return this.withLineSiteNames(orgId, cart);
  }

  // Fills each cart with the name of its channel and of the store the customer chose
  private async withCartNames(
    orgId: string,
    salesOrganizationId: string,
    carts: CartRow[],
  ): Promise<CartResponseDto[]> {
    if (carts.length === 0) return [];
    const channels = await this.salesOrganizations.listChannels(salesOrganizationId);
    const nameOf = new Map(channels.map((channel) => [channel.distributionChannelId, channel.channelName]));
    const named = await this.ownerNames.withOptionalSiteNames(
      orgId,
      carts.map((cart) => ({ ...cart, siteId: cart.selectedSiteId })),
    );
    return named.map(({ siteId: _siteId, siteCode: _siteCode, siteName, ...cart }) => {
      const distributionChannelName = nameOf.get(cart.distributionChannelId);
      // A channel switched off for the sales organization after a cart was opened in it still names the cart
      if (distributionChannelName === undefined) {
        throw new BadRequestException({
          label: 'Channel No Longer Sold Through',
          detail: `${cart.partyName}'s cart belongs to a channel this sales organization no longer sells through.`,
        });
      }
      return { ...cart, distributionChannelName, selectedSiteName: siteName };
    });
  }

  // Fills each line with the name of the site it ships from
  private async withSiteNames(orgId: string, lines: LineRow[]): Promise<CartLineResponseDto[]> {
    const named = await this.ownerNames.withOptionalSiteNames(
      orgId,
      lines.map((line) => ({ ...line, siteId: line.deliveringSiteId })),
    );
    return named.map(({ siteId: _siteId, siteCode: _siteCode, siteName, ...line }) => ({
      ...line,
      deliveringSiteName: siteName,
    }));
  }

  private async withLineSiteNames(orgId: string, cart: LinesRow): Promise<CartLinesResponseDto> {
    return { ...cart, items: await this.withSiteNames(orgId, cart.items) };
  }
}
