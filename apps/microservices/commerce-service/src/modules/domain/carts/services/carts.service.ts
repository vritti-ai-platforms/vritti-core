import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import { type TableState } from '@vritti/api-sdk/data-table';
import { and, asc, desc } from '@vritti/api-sdk/drizzle-orm';
import { ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import { pluralize } from '@vritti/api-sdk/pluralize';
import type { SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type Cart, cartItems, carts, offerings, offeringVariants, parties } from '@/db/schema';
import { CartDetailDto, type CartLineRow } from '../dto/entity/cart.dto';
import { CartCountsDto } from '../dto/entity/cart-counts.dto';
import { CartItemsDomainRepository } from '../repositories/cart-items.repository';
import { type CartKey, type CartScope, CartsDomainRepository } from '../repositories/carts.repository';

// The bound the `ck_cart_items_quantity` CHECK enforces. Kept in step with it by hand
const MAX_QUANTITY = 99;

// A cart holds what a customer means to buy from one sales organization through one channel. It knows its lines and
// the site each ships from; what a line costs is the catalog's to say, so reads here are unpriced
@Injectable()
export class CartsDomainService {
  private readonly logger = new Logger(CartsDomainService.name);

  // What the table may filter, search and sort on
  private static readonly FIELD_MAP: FieldMap = {
    partyName: { column: parties.displayName, type: 'string' },
    distributionChannelId: { column: carts.distributionChannelId, type: 'string' },
    createdAt: { column: carts.createdAt, type: 'string' },
    updatedAt: { column: carts.updatedAt, type: 'string' },
  };

  // Search runs ILIKE, which timestamps don't support — so it only covers the text columns
  private static readonly SEARCH_FIELD_MAP: FieldMap = {
    partyName: CartsDomainService.FIELD_MAP.partyName,
  };

  // What the items table may filter, search and sort on
  private static readonly ITEM_FIELD_MAP: FieldMap = {
    name: { column: offerings.name, type: 'string' },
    code: { column: offeringVariants.code, type: 'string' },
    quantity: { column: cartItems.quantity, type: 'number' },
    createdAt: { column: cartItems.createdAt, type: 'string' },
  };

  // Search runs ILIKE, which timestamps and numbers don't support — so it only covers the text columns
  private static readonly ITEM_SEARCH_FIELD_MAP: FieldMap = {
    name: CartsDomainService.ITEM_FIELD_MAP.name,
    code: CartsDomainService.ITEM_FIELD_MAP.code,
  };

  constructor(
    private readonly repository: CartsDomainRepository,
    private readonly itemsRepository: CartItemsDomainRepository,
  ) {}

  // Opens a cart for a shopper, or returns the one they already hold
  async open(scope: CartScope, partyId: string): Promise<{ cart: Cart; opened: boolean }> {
    const result = await this.repository.findOrCreateForParty(scope, partyId);
    if (result.opened) this.logger.log(`cart ${result.cart.id} opened for party ${partyId}`);
    return result;
  }

  // Adds a product to the shopper's cart, opening one if this is their first line; the line ships from the given site
  async addItem(
    scope: CartScope,
    partyId: string,
    line: { code: string; quantity: number; deliveringSiteId: string | null },
  ): Promise<Cart> {
    const quantity = CartsDomainService.requireQuantity(line.quantity);
    const { cart } = await this.open(scope, partyId);
    await this.repository.upsertItem(cart, line.code, quantity, line.deliveringSiteId);
    this.logger.log(`cart ${cart.id} — party ${partyId} added ${line.code} x${quantity}`);
    return cart;
  }

  // Adds a line to a cart on a shopper's behalf, naming the product by its variant
  async addItemToCart(
    cartId: string,
    line: { offeringVariantId: string; quantity: number; deliveringSiteId: string | null },
  ): Promise<Cart> {
    const quantity = CartsDomainService.requireQuantity(line.quantity);
    const cart = await this.requireCartById(cartId);
    await this.repository.upsertItem(
      cart,
      await this.requireCode(line.offeringVariantId),
      quantity,
      line.deliveringSiteId,
    );
    this.logger.log(`cart ${cartId} — staff added ${line.offeringVariantId} x${quantity}`);
    return cart;
  }

  // Sets a line to an exact quantity. Zero is not accepted — removing is its own operation
  async updateItem(scope: CartKey, partyId: string, code: string, quantity: number): Promise<Cart> {
    const cart = await this.requireCart(scope, partyId);
    const updated = await this.repository.setItemQuantity(cart.id, code, CartsDomainService.requireQuantity(quantity));
    if (!updated) throw new NotFoundException('That item is not in your cart.');
    return cart;
  }

  // Sets a line to an exact quantity on a shopper's behalf
  async updateItemInCart(cartId: string, offeringVariantId: string, quantity: number): Promise<Cart> {
    const cart = await this.requireCartById(cartId);
    const code = await this.requireCode(offeringVariantId);
    const updated = await this.repository.setItemQuantity(cartId, code, CartsDomainService.requireQuantity(quantity));
    if (!updated) throw new NotFoundException('That item is not in their cart.');
    return cart;
  }

  // Sets the store a shopper buys from, or clears it; every line then ships from the sites given for it
  async setSelectedSite(
    cart: Cart,
    selectedSiteId: string | null,
    lineSites: { code: string; deliveringSiteId: string | null }[],
  ): Promise<void> {
    await this.repository.update(cart.id, { selectedSiteId });
    await this.setDeliveringSites(cart.id, lineSites);
  }

  // Records the site each given line ships from
  async setDeliveringSites(
    cartId: string,
    lineSites: { code: string; deliveringSiteId: string | null }[],
  ): Promise<void> {
    for (const line of lineSites) {
      await this.repository.setItemDeliveringSite(cartId, line.code, line.deliveringSiteId);
    }
  }

  // Takes paid-for quantities out of a cart, leaving anything added since checkout
  async consumeOrderedLines(cartId: string, lines: { code: string; quantity: number }[]): Promise<void> {
    for (const line of lines) {
      await this.repository.consumeItem(cartId, line.code, line.quantity);
    }
    this.logger.log(`cart ${cartId} — consumed ${pluralize('paid line', lines.length, true)}`);
  }

  // Empties the shopper's cart, keeping it open
  async clear(scope: CartKey, partyId: string): Promise<SuccessResponseDto> {
    const cart = await this.repository.findByParty(scope, partyId);
    if (cart) await this.repository.deleteAllItems(cart.id);
    return { success: true, message: 'Cart emptied.' };
  }

  // One cart with the shopper it belongs to
  async findById(id: string): Promise<CartDetailDto> {
    const cart = await this.repository.findByIdWithParty(id);
    if (!cart) throw new NotFoundException('Cart not found.');
    return CartDetailDto.from(cart);
  }

  // The carts open in this workspace
  async findForTable(state: TableState): Promise<{ result: CartDetailDto[]; count: number }> {
    const where =
      and(
        FilterProcessor.buildWhere(state.filters, CartsDomainService.FIELD_MAP),
        FilterProcessor.buildSearch(state.search, CartsDomainService.SEARCH_FIELD_MAP),
      ) || undefined;
    const orderBy = FilterProcessor.buildOrderBy(state.sort, CartsDomainService.FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;

    const { result, count } = await this.repository.findForTable({
      where,
      orderBy: orderBy.length > 0 ? orderBy : [desc(carts.updatedAt)],
      limit,
      offset,
    });
    return { result: result.map((row) => CartDetailDto.from(row)), count };
  }

  // One page of a cart's lines for the data table
  async findLinesForTable(cartId: string, state: TableState): Promise<{ result: CartLineRow[]; count: number }> {
    const where = and(
      FilterProcessor.buildWhere(state.filters, CartsDomainService.ITEM_FIELD_MAP),
      FilterProcessor.buildSearch(state.search, CartsDomainService.ITEM_SEARCH_FIELD_MAP),
    );
    const orderBy = FilterProcessor.buildOrderBy(state.sort, CartsDomainService.ITEM_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    return this.itemsRepository.findForTable(cartId, {
      where,
      orderBy: orderBy.length > 0 ? orderBy : [asc(cartItems.createdAt)],
      limit,
      offset,
    });
  }

  // Counts a cart's lines, for its Items tab
  async findCounts(id: string): Promise<CartCountsDto> {
    return CartCountsDto.from(await this.repository.findCountsOrThrow(id));
  }

  // The shopper's cart with a sales organization through one channel, when they hold one
  findCart(scope: CartKey, partyId: string): Promise<Cart | undefined> {
    return this.repository.findByParty(scope, partyId);
  }

  // A cart by its id, throwing when this workspace cannot reach it
  async requireCartById(id: string): Promise<Cart> {
    const cart = await this.repository.findById(id);
    if (!cart) throw new NotFoundException('Cart not found.');
    return cart;
  }

  // Every cart a person holds that this workspace can reach
  findCartsOfParty(partyId: string): Promise<Cart[]> {
    return this.repository.findAllByParty(partyId);
  }

  // The lines of one cart, oldest first
  findLines(cartId: string): Promise<CartLineRow[]> {
    return this.itemsRepository.findByCart(cartId);
  }

  // The lines of several carts, oldest first
  findLinesOfCarts(cartIds: string[]): Promise<CartLineRow[]> {
    return this.itemsRepository.findByCarts(cartIds);
  }

  // How many of each product the party holds in their cart
  findQuantities(scope: CartKey, partyId: string): Promise<{ code: string; quantity: number }[]> {
    return this.repository.findQuantitiesForParty(scope, partyId);
  }

  // Closes a cart outright — the lines go with it
  async delete(id: string): Promise<SuccessResponseDto> {
    await this.requireCartById(id);
    await this.repository.delete(id);
    return { success: true, message: 'Cart closed.' };
  }

  // Removes a line from the shopper's cart
  async removeItem(scope: CartKey, partyId: string, code: string): Promise<Cart> {
    const cart = await this.requireCart(scope, partyId);
    const removed = await this.repository.deleteItem(cart.id, code);
    if (removed === 0) throw new NotFoundException('That item is not in your cart.');
    return cart;
  }

  // Removes a line on a shopper's behalf
  async removeItemFromCart(cartId: string, offeringVariantId: string): Promise<Cart> {
    const cart = await this.requireCartById(cartId);
    const removed = await this.repository.deleteItem(cartId, await this.requireCode(offeringVariantId));
    if (removed === 0) throw new NotFoundException('That item is not in their cart.');
    return cart;
  }

  // The shopper's cart here, or a refusal — for the operations that edit an existing line
  private async requireCart(scope: CartKey, partyId: string): Promise<Cart> {
    const cart = await this.repository.findByParty(scope, partyId);
    if (!cart) throw new NotFoundException('That item is not in your cart.');
    return cart;
  }

  // Staff screens address a product by id; a line is keyed by code, so the id is translated once at the edge
  private async requireCode(offeringVariantId: string): Promise<string> {
    const code = await this.repository.findCodeByVariantId(offeringVariantId);
    if (!code) throw new NotFoundException('That product no longer exists.');
    return code;
  }

  private static requireQuantity(quantity: number): number {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw new ConflictException({
        label: 'Invalid Quantity',
        detail: `Choose a quantity between 1 and ${MAX_QUANTITY}.`,
      });
    }
    return quantity;
  }
}
