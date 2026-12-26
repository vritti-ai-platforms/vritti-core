import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  bigint,
  boolean,
  decimal,
  index,
  integer,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { catalogPriceRecords } from './catalog-price-records';
import { commerceSchema } from './commerce-schema';
import { pricingSchemeStepKindEnum } from './enums';
import { orderItems } from './orders';
import { priceElements } from './price-elements';
import { taxComponents } from './tax-components';

export const orderItemPrices = commerceSchema.table(
  'order_item_prices',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    orderItemId: uuid('order_item_id')
      .notNull()
      .references(() => orderItems.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    stepNumber: integer('step_number').notNull(),
    kind: pricingSchemeStepKindEnum('kind').notNull(),
    priceElementId: uuid('price_element_id').references(() => priceElements.id, { onDelete: 'set null' }),
    catalogPriceRecordId: uuid('catalog_price_record_id').references(() => catalogPriceRecords.id, {
      onDelete: 'set null',
    }),
    taxComponentId: uuid('tax_component_id').references(() => taxComponents.id, { onDelete: 'set null' }),
    name: varchar('name', { length: 255 }).notNull(),
    basis: bigint('basis', { mode: 'bigint' }),
    percent: decimal('percent', { precision: 7, scale: 4, mode: 'number' }),
    rate: bigint('rate', { mode: 'bigint' }),
    value: bigint('value', { mode: 'bigint' }).notNull(),
    isReplaced: boolean('is_replaced').notNull().default(false),
    isStatistical: boolean('is_statistical').notNull().default(false),
    isExcluded: boolean('is_excluded').notNull().default(false),
    isTax: boolean('is_tax').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_order_item_prices_item_position').on(table.orderItemId, table.position),
    index('idx_order_item_prices_element').on(table.priceElementId),
    index('idx_order_item_prices_record').on(table.catalogPriceRecordId),
    index('idx_order_item_prices_tax_component').on(table.taxComponentId),
    orgIsolationPolicy(),
  ],
);

export type OrderItemPrice = typeof orderItemPrices.$inferSelect;
export type NewOrderItemPrice = typeof orderItemPrices.$inferInsert;
