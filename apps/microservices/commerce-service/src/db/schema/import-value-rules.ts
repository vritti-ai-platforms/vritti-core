import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, check, decimal, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';

export const importValueRules = commerceSchema.table(
  'import_value_rules',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    countryCode: varchar('country_code', { length: 2 }).notNull(),
    includesFreight: boolean('includes_freight').notNull(),
    includesInsurance: boolean('includes_insurance').notNull(),
    assumedFreightPercent: decimal('assumed_freight_percent', { precision: 7, scale: 4 }),
    assumedInsurancePercent: decimal('assumed_insurance_percent', { precision: 7, scale: 4 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_import_value_rules_org_country').on(table.organizationId, table.countryCode),
    check(
      'import_value_rules_assumed_chk',
      sql`(${table.assumedFreightPercent} is null or (${table.includesFreight} and ${table.assumedFreightPercent} > 0))
        and (${table.assumedInsurancePercent} is null or (${table.includesInsurance} and ${table.assumedInsurancePercent} > 0))`,
    ),
    orgIsolationPolicy(),
  ],
);

export type ImportValueRule = typeof importValueRules.$inferSelect;
export type NewImportValueRule = typeof importValueRules.$inferInsert;
