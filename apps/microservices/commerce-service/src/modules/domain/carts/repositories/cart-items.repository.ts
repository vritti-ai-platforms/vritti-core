import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService, type RepositoryJoin } from '@vritti/api-sdk/database';
import { and, asc, eq, inArray, type SQL } from '@vritti/api-sdk/drizzle-orm';
import { cartItems, offerings, offeringVariants } from '@/db/schema';
import type { CartLineRow } from '../dto/entity/cart.dto';

@Injectable()
export class CartItemsDomainRepository extends PrimaryBaseRepository<typeof cartItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, cartItems);
  }

  // Every line of one cart, oldest first
  findByCart(cartId: string): Promise<CartLineRow[]> {
    return this.findAllWithSelect<CartLineRow>({
      select: this.selection(),
      joins: this.joins(),
      where: eq(cartItems.cartId, cartId),
      orderBy: [asc(cartItems.createdAt)],
    });
  }

  // Every line of several carts, oldest first
  findByCarts(cartIds: string[]): Promise<CartLineRow[]> {
    if (cartIds.length === 0) return Promise.resolve([]);
    return this.findAllWithSelect<CartLineRow>({
      select: this.selection(),
      joins: this.joins(),
      where: inArray(cartItems.cartId, cartIds),
      orderBy: [asc(cartItems.createdAt)],
    });
  }

  // One cart's lines for the data table — filtered, sorted and paged by the table's own state
  findForTable(
    cartId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: CartLineRow[]; count: number }> {
    return this.findAllAndCount<CartLineRow>({
      select: this.selection(),
      joins: this.joins(),
      where: and(eq(cartItems.cartId, cartId), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // A cart line with the variant and offering it names; what it costs is the catalog's to say
  private selection() {
    return {
      id: cartItems.id,
      cartId: cartItems.cartId,
      offeringId: offeringVariants.offeringId,
      offeringVariantId: offeringVariants.id,
      quantity: cartItems.quantity,
      deliveringSiteId: cartItems.deliveringSiteId,
      code: offeringVariants.code,
      offeringName: offerings.name,
      dimensions: offeringVariants.dimensions,
      attributes: offeringVariants.attributes,
      createdAt: cartItems.createdAt,
    };
  }

  private joins(): RepositoryJoin[] {
    return [
      {
        table: offeringVariants,
        on: and(
          eq(offeringVariants.organizationId, cartItems.organizationId),
          eq(offeringVariants.code, cartItems.code),
        ),
        type: 'inner',
      },
      { table: offerings, on: eq(offerings.id, offeringVariants.offeringId), type: 'inner' },
    ];
  }
}
