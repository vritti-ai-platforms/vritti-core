import { eq, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  codeCheck,
  index,
  QueryBuilder,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';

export const purchasingGroups = commerceSchema.table(
  'purchasing_groups',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    code: varchar('code', { length: 100 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    email: varchar('email', { length: 255 }),
    phone: varchar('phone', { length: 50 }),
    isDefault: boolean('is_default').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_purchasing_groups_org_code').on(table.organizationId, table.code),
    uniqueIndex('uq_purchasing_groups_org_default').on(table.organizationId).where(sql`${table.isDefault}`),
    codeCheck('purchasing_groups_code_chk', table.code),
    index('idx_purchasing_groups_org').on(table.organizationId),
    orgIsolationPolicy(),
  ],
);

export type PurchasingGroup = typeof purchasingGroups.$inferSelect;
export type NewPurchasingGroup = typeof purchasingGroups.$inferInsert;

export type PurchasingGroupNames = { purchasingGroupName: string | null; purchasingGroupCode: string | null };

// The name and code of the purchasing group a row points at, read beside the row; null while it has none
export function purchasingGroupNamesSql(groupId: AnyPgColumn): {
  purchasingGroupName: SQL<string | null>;
  purchasingGroupCode: SQL<string | null>;
} {
  const read = (column: AnyPgColumn) =>
    sql<string | null>`(${new QueryBuilder()
      .select({ value: column })
      .from(purchasingGroups)
      .where(eq(purchasingGroups.id, groupId))})`;
  return { purchasingGroupName: read(purchasingGroups.name), purchasingGroupCode: read(purchasingGroups.code) };
}
