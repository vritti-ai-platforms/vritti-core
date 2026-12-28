import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, check, decimal, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, salesOrganizationIdColumn, salesOrgOwnedPolicies } from '@vritti/workspace-scope';
import { catalogPriceRecords } from './catalog-price-records';
import { commerceSchema } from './commerce-schema';

export const catalogPriceRecordScales = commerceSchema.table(
  'catalog_price_record_scales',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    salesOrganizationId: salesOrganizationIdColumn().notNull(),
    priceRecordId: uuid('price_record_id')
      .notNull()
      .references(() => catalogPriceRecords.id, { onDelete: 'cascade' }),
    scaleQuantity: decimal('scale_quantity', { precision: 12, scale: 3 }),
    scaleValue: bigint('scale_value', { mode: 'bigint' }),
    amount: bigint('amount', { mode: 'bigint' }),
    percent: decimal('percent', { precision: 7, scale: 4, mode: 'number' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_catalog_price_record_scales_quantity').on(table.priceRecordId, table.scaleQuantity),
    unique('uq_catalog_price_record_scales_value').on(table.priceRecordId, table.scaleValue),
    check(
      'catalog_price_record_scales_level_chk',
      sql`(${table.scaleQuantity} is null) <> (${table.scaleValue} is null)`,
    ),
    check(
      'catalog_price_record_scales_quantity_chk',
      sql`${table.scaleQuantity} is null or ${table.scaleQuantity} > 0`,
    ),
    check('catalog_price_record_scales_scale_value_chk', sql`${table.scaleValue} is null or ${table.scaleValue} > 0`),
    check('catalog_price_record_scales_value_chk', sql`(${table.amount} is null) <> (${table.percent} is null)`),
    check(
      'catalog_price_record_scales_percent_chk',
      sql`${table.percent} is null or (${table.percent} > 0 and ${table.percent} <= 1000)`,
    ),
    check('catalog_price_record_scales_amount_chk', sql`${table.amount} is null or ${table.amount} >= 0`),
    ...salesOrgOwnedPolicies({ servedReads: true, supplyReads: true }),
  ],
);

export type CatalogPriceRecordScale = typeof catalogPriceRecordScales.$inferSelect;
export type NewCatalogPriceRecordScale = typeof catalogPriceRecordScales.$inferInsert;
