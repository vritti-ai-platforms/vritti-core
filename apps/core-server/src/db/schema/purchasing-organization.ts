import type { FeatureLocks } from '@vritti/api-sdk/catalog-resolver';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgPolicy,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { coreSchema } from './core-schema';
import { organizations } from './organizations';

export const purchasingOrganizations = coreSchema.table(
  'purchasing_organizations',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: uuid('organization_id')
      .notNull()
      .default(sql.raw("cast(current_setting('app.org_id') as uuid)"))
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: varchar('name', { length: 255 }).notNull(),
    code: varchar('code', { length: 100 }).notNull(),
    // Per-feature lock deny-list gating PURCHASING_ORG-scope features here; null = inherit the full plan
    featureLocks: jsonb('feature_locks').$type<FeatureLocks>(),
    isActive: boolean('is_active').notNull().default(true),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('purchasing_organizations_organization_id_idx').on(table.organizationId),
    uniqueIndex('purchasing_organizations_org_code_unique').on(table.organizationId, table.code),
    pgPolicy('org_isolation', {
      for: 'all',
      using: sql`organization_id = (select nullif(current_setting('app.org_id', true), '')::uuid)`,
    }),
  ],
);

export type PurchasingOrganization = typeof purchasingOrganizations.$inferSelect;
export type NewPurchasingOrganization = typeof purchasingOrganizations.$inferInsert;
