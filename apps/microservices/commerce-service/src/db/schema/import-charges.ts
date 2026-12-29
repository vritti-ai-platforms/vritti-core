import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  bigint,
  boolean,
  check,
  codeCheck,
  integer,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { importChargeKindEnum } from './enums';

export const importCharges = commerceSchema.table(
  'import_charges',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    countryCode: varchar('country_code', { length: 2 }).notNull(),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    kind: importChargeKindEnum('kind').notNull(),
    sequence: integer('sequence').notNull(),
    onCustomsValue: boolean('on_customs_value').notNull(),
    appliesToAllGoods: boolean('applies_to_all_goods').notNull(),
    isRecoverable: boolean('is_recoverable').notNull(),
    minimumAmount: bigint('minimum_amount', { mode: 'bigint' }),
    maximumAmount: bigint('maximum_amount', { mode: 'bigint' }),
    limitCurrencyCode: varchar('limit_currency_code', { length: 3 }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_import_charges_org_country_code').on(table.organizationId, table.countryCode, table.code),
    unique('uq_import_charges_org_country_sequence').on(table.organizationId, table.countryCode, table.sequence),
    codeCheck('import_charges_code_chk', table.code),
    check(
      'import_charges_limits_chk',
      sql`(${table.minimumAmount} is null or ${table.minimumAmount} > 0)
        and (${table.maximumAmount} is null or ${table.maximumAmount} > 0)
        and (${table.minimumAmount} is null or ${table.maximumAmount} is null or ${table.minimumAmount} <= ${table.maximumAmount})
        and ((${table.limitCurrencyCode} is null) = (${table.minimumAmount} is null and ${table.maximumAmount} is null))`,
    ),
    orgIsolationPolicy(),
  ],
);

export type ImportCharge = typeof importCharges.$inferSelect;
export type NewImportCharge = typeof importCharges.$inferInsert;
