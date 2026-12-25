import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, index, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, salesOrganizationIdColumn, salesOrgOwnedPolicies } from '@vritti/workspace-scope';
import { catalogs } from './catalogs';
import { commerceSchema } from './commerce-schema';
import { inventoryItemMrps } from './inventory-item-mrps';
import { offeringVariants } from './offering-variants';

export const catalogListings = commerceSchema.table(
  'catalog_listings',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    salesOrganizationId: salesOrganizationIdColumn().notNull(),
    catalogId: uuid('catalog_id')
      .notNull()
      .references(() => catalogs.id, { onDelete: 'cascade' }),
    offeringVariantId: uuid('offering_variant_id')
      .notNull()
      .references(() => offeringVariants.id, { onDelete: 'cascade' }),
    inventoryItemMrpId: uuid('inventory_item_mrp_id').references(() => inventoryItemMrps.id, { onDelete: 'restrict' }),
    deliveringSiteId: uuid('delivering_site_id'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_catalog_listings')
      .on(table.catalogId, table.offeringVariantId, table.inventoryItemMrpId)
      .nullsNotDistinct(),
    index('idx_catalog_listings_variant').on(table.offeringVariantId),
    index('idx_catalog_listings_mrp').on(table.inventoryItemMrpId),
    ...salesOrgOwnedPolicies({ servedReads: true }),
  ],
);

export type CatalogListing = typeof catalogListings.$inferSelect;
export type NewCatalogListing = typeof catalogListings.$inferInsert;
