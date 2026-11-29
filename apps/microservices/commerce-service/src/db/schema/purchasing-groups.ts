import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, index, timestamp, uniqueIndex, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { commerceSchema } from './commerce-schema';
import { organizationIdColumn, orgIsolationPolicy } from './workspace-scope';

export const purchasingGroups = commerceSchema.table(
  'purchasing_groups',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    code: varchar('code', { length: 100 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    email: varchar('email', { length: 255 }),
    phone: varchar('phone', { length: 50 }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_purchasing_groups_org_code').on(table.organizationId, table.code),
    index('idx_purchasing_groups_org').on(table.organizationId),
    orgIsolationPolicy(),
  ],
);

export type PurchasingGroup = typeof purchasingGroups.$inferSelect;
export type NewPurchasingGroup = typeof purchasingGroups.$inferInsert;
