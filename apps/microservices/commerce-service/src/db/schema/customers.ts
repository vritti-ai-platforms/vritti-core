import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, index, text, timestamp, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';

export const customers = commerceSchema.table(
  'customers',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    name: varchar('name', { length: 255 }).notNull(),
    phone: varchar('phone', { length: 32 }),
    email: varchar('email', { length: 255 }),
    notes: text('notes'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('idx_customers_site').on(table.organizationId, table.siteId),
    index('idx_customers_phone').on(table.phone),
    index('idx_customers_email').on(table.email),
    ...siteDocumentPolicies(),
  ],
);

export type Customer = typeof customers.$inferSelect;
export type NewCustomer = typeof customers.$inferInsert;
