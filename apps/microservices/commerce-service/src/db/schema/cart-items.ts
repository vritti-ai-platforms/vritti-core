import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, foreignKey, integer, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, salesOrganizationIdColumn, salesOrgOwnedPolicies } from '@vritti/workspace-scope';
import { carts } from './carts';
import { commerceSchema } from './commerce-schema';
import { offeringVariants } from './offering-variants';

export const cartItems = commerceSchema.table(
  'cart_items',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    salesOrganizationId: salesOrganizationIdColumn().notNull(),
    cartId: uuid('cart_id')
      .notNull()
      .references(() => carts.id, { onDelete: 'cascade' }),
    code: varchar('code', { length: 200 }).notNull(),
    quantity: integer('quantity').notNull().default(1),
    deliveringSiteId: uuid('delivering_site_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_cart_items_cart_variant').on(table.cartId, table.code),
    // A code is unique per organization, never globally, so the reference carries both columns.
    // uq_offering_variants_org_code is what makes this a legal FK target.
    foreignKey({
      columns: [table.organizationId, table.code],
      foreignColumns: [offeringVariants.organizationId, offeringVariants.code],
      name: 'fk_cart_items_variant_code',
    }).onDelete('cascade'),
    check('ck_cart_items_quantity', sql`${table.quantity} > 0 and ${table.quantity} <= 99`),
    ...salesOrgOwnedPolicies({ orgWrites: true }),
  ],
);

export type CartItem = typeof cartItems.$inferSelect;
export type NewCartItem = typeof cartItems.$inferInsert;
