import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, check, date, decimal, index, timestamp, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, salesOrganizationIdColumn, salesOrgOwnedPolicies } from '@vritti/workspace-scope';
import { catalogs } from './catalogs';
import { categories } from './categories';
import { commerceSchema } from './commerce-schema';
import { priceKeyFieldEnum, priceScaleTypeEnum } from './enums';
import { offeringVariants } from './offering-variants';
import { parties } from './parties';
import { priceElements } from './price-elements';
import { priceLists } from './price-lists';
import { taxClasses } from './tax-classes';
import { uom } from './uom';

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
    taxClassId: uuid('tax_class_id').references(() => taxClasses.id, { onDelete: 'restrict' }),
    departureCountryCode: varchar('departure_country_code', { length: 2 }),
    departureRegion: varchar('departure_region', { length: 100 }),
    destinationCountryCode: varchar('destination_country_code', { length: 2 }),
    destinationRegion: varchar('destination_region', { length: 100 }),
    keyFields: priceKeyFieldEnum('key_fields').array().notNull(),
    amount: bigint('amount', { mode: 'bigint' }),
    currencyCode: varchar('currency_code', { length: 3 }),
    percent: decimal('percent', { precision: 7, scale: 4, mode: 'number' }),
    perQuantity: decimal('per_quantity', { precision: 12, scale: 3 }).notNull().default('1'),
    uomId: uuid('uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    scaleUomId: uuid('scale_uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    scaleType: priceScaleTypeEnum('scale_type'),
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
      'catalog_price_records_key_fields_chk',
      sql`(${table.partyId} is not null) = ('CUSTOMER' = any(${table.keyFields}))
        and (${table.siteId} is not null) = ('SITE' = any(${table.keyFields}))
        and (${table.priceListId} is not null) = ('PRICE_LIST' = any(${table.keyFields}))
        and (${table.offeringVariantId} is not null) = ('ITEM' = any(${table.keyFields}))
        and (${table.categoryId} is not null) = ('CATEGORY' = any(${table.keyFields}))
        and (${table.taxClassId} is not null) = ('ITEM_TAX_CLASS' = any(${table.keyFields}::text[]))
        and (${table.departureCountryCode} is not null) = ('DEPARTURE_COUNTRY' = any(${table.keyFields}::text[]))
        and (${table.departureRegion} is not null) = ('DEPARTURE_REGION' = any(${table.keyFields}::text[]))
        and (${table.destinationCountryCode} is not null) = ('DESTINATION_COUNTRY' = any(${table.keyFields}::text[]))
        and (${table.destinationRegion} is not null) = ('DESTINATION_REGION' = any(${table.keyFields}::text[]))`,
    ),
    check(
      'catalog_price_records_value_chk',
      sql`(${table.amount} is null) <> (${table.percent} is null) and (${table.amount} is null) = (${table.currencyCode} is null)`,
    ),
    check(
      'catalog_price_records_percent_chk',
      sql`${table.percent} is null or (${table.percent} > 0 and ${table.percent} <= 1000)`,
    ),
    check('catalog_price_records_unit_chk', sql`${table.amount} is not null or ${table.uomId} is null`),
    check('catalog_price_records_per_quantity_chk', sql`${table.perQuantity} > 0`),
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
    index('idx_catalog_price_records_key').on(table.catalogId, table.priceElementId, table.keyFields),
    index('idx_catalog_price_records_party').on(table.partyId),
    index('idx_catalog_price_records_price_list').on(table.priceListId),
    index('idx_catalog_price_records_element').on(table.priceElementId),
    index('idx_catalog_price_records_variant').on(table.offeringVariantId),
    index('idx_catalog_price_records_category').on(table.categoryId),
    index('idx_catalog_price_records_tax_class').on(table.taxClassId),
    index('idx_catalog_price_records_uom').on(table.uomId),
    index('idx_catalog_price_records_scale_uom').on(table.scaleUomId),
    ...salesOrgOwnedPolicies({ servedReads: true }),
  ],
);

export type CatalogPriceRecord = typeof catalogPriceRecords.$inferSelect;
export type NewCatalogPriceRecord = typeof catalogPriceRecords.$inferInsert;
