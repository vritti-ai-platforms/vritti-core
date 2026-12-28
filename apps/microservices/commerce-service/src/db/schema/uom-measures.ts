import { sql } from '@vritti/api-sdk/drizzle-orm';
import { timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';

export const uomMeasures = commerceSchema.table(
  'uom_measures',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    standardCode: varchar('standard_code', { length: 40 }),
    name: varchar('name', { length: 100 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_uom_measures_org_standard').on(table.organizationId, table.standardCode),
    unique('uq_uom_measures_org_name').on(table.organizationId, table.name),
    orgIsolationPolicy(),
  ],
);

export type UomMeasure = typeof uomMeasures.$inferSelect;
export type NewUomMeasure = typeof uomMeasures.$inferInsert;
