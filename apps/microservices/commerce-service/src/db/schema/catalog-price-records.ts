import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, check, date, decimal, index, timestamp, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, salesOrganizationIdColumn, salesOrgOwnedPolicies } from '@vritti/workspace-scope';
import { catalogs } from './catalogs';
import { categories } from './categories';
import { commerceSchema } from './commerce-schema';
import { offeringVariants } from './offering-variants';
import { parties } from './parties';
import { priceElements } from './price-elements';
import { priceLists } from './price-lists';

export const catalogPriceRecords = commerceSchema.table(
  'catalog_price_records',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    salesOrganizationId: salesOrganizationIdColumn().notNull(),
    catalogId: uuid('catalog_id')
      .notNull()
      .references(() => catalogs.id, { onDelete: 'cascade' }),
    priceElementId: uuid('price_element_id')
      .notNull()
      .references(() => priceElements.id, { onDelete: 'restrict' }),
    partyId: uuid('party_id').references(() => parties.id, { onDelete: 'cascade' }),
    siteId: uuid('site_id'),
    priceListId: uuid('price_list_id').references(() => priceLists.id, { onDelete: 'restrict' }),
    offeringVariantId: uuid('offering_variant_id').references(() => offeringVariants.id, { onDelete: 'cascade' }),
    categoryId: uuid('category_id').references(() => categories.id, { onDelete: 'cascade' }),
    amount: bigint('amount', { mode: 'bigint' }),
    currencyCode: varchar('currency_code', { length: 3 }),
    percent: decimal('percent', { precision: 7, scale: 4, mode: 'number' }),
    validFrom: date('valid_from', { mode: 'string' }).notNull(),
    validTo: date('valid_to', { mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check(
      'catalog_price_records_who_chk',
      sql`num_nonnulls(${table.partyId}, ${table.siteId}, ${table.priceListId}) <= 1`,
    ),
    check('catalog_price_records_what_chk', sql`num_nonnulls(${table.offeringVariantId}, ${table.categoryId}) <= 1`),
    check(
      'catalog_price_records_value_chk',
      sql`(${table.amount} is null) <> (${table.percent} is null) and (${table.amount} is null) = (${table.currencyCode} is null)`,
    ),
    check(
      'catalog_price_records_percent_chk',
      sql`${table.percent} is null or (${table.percent} > 0 and ${table.percent} <= 1000)`,
    ),
    check('catalog_price_records_amount_chk', sql`${table.amount} is null or ${table.amount} >= 0`),
    check(
      'catalog_price_records_validity_chk',
      sql`${table.validTo} is null or ${table.validTo} >= ${table.validFrom}`,
    ),
    index('idx_catalog_price_records_lookup').on(
      table.catalogId,
      table.priceElementId,
      table.offeringVariantId,
      table.categoryId,
    ),
    index('idx_catalog_price_records_party').on(table.partyId),
    index('idx_catalog_price_records_price_list').on(table.priceListId),
    index('idx_catalog_price_records_element').on(table.priceElementId),
    index('idx_catalog_price_records_variant').on(table.offeringVariantId),
    index('idx_catalog_price_records_category').on(table.categoryId),
    ...salesOrgOwnedPolicies({ servedReads: true }),
  ],
);

export type CatalogPriceRecord = typeof catalogPriceRecords.$inferSelect;
export type NewCatalogPriceRecord = typeof catalogPriceRecords.$inferInsert;
