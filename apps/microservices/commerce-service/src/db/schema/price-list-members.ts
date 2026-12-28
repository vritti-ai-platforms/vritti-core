import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, index, timestamp, uniqueIndex, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, salesOrganizationIdColumn, salesOrgOwnedPolicies } from '@vritti/workspace-scope';
import { catalogs } from './catalogs';
import { commerceSchema } from './commerce-schema';
import { parties } from './parties';
import { priceLists } from './price-lists';

export const priceListMembers = commerceSchema.table(
  'price_list_members',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    salesOrganizationId: salesOrganizationIdColumn().notNull(),
    catalogId: uuid('catalog_id')
      .notNull()
      .references(() => catalogs.id, { onDelete: 'cascade' }),
    priceListId: uuid('price_list_id')
      .notNull()
      .references(() => priceLists.id, { onDelete: 'restrict' }),
    partyId: uuid('party_id').references(() => parties.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    check('price_list_members_member_chk', sql`num_nonnulls(${table.partyId}, ${table.siteId}) = 1`),
    uniqueIndex('uq_price_list_members_catalog_party')
      .on(table.catalogId, table.partyId)
      .where(sql`${table.partyId} is not null`),
    uniqueIndex('uq_price_list_members_catalog_site')
      .on(table.catalogId, table.siteId)
      .where(sql`${table.siteId} is not null`),
    index('idx_price_list_members_price_list').on(table.priceListId),
    index('idx_price_list_members_party').on(table.partyId),
    ...salesOrgOwnedPolicies({ servedReads: true, supplyReads: true }),
  ],
);

export type PriceListMember = typeof priceListMembers.$inferSelect;
export type NewPriceListMember = typeof priceListMembers.$inferInsert;
