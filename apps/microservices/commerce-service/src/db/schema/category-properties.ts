import { sql } from '@vritti/api-sdk/drizzle-orm';
import { index, integer, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { categories } from './categories';
import { commerceSchema } from './commerce-schema';
import { properties } from './properties';

export const categoryProperties = commerceSchema.table(
  'category_properties',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
    propertyId: uuid('property_id')
      .notNull()
      .references(() => properties.id, { onDelete: 'restrict' }),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_category_properties_category_property').on(table.categoryId, table.propertyId),
    index('idx_category_properties_category').on(table.categoryId, table.sortOrder),
    index('idx_category_properties_property').on(table.propertyId),
    orgIsolationPolicy(),
  ],
);

export type CategoryProperty = typeof categoryProperties.$inferSelect;
export type NewCategoryProperty = typeof categoryProperties.$inferInsert;
