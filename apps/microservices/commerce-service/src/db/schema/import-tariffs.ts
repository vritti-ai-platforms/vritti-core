import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, check, date, decimal, index, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { importTariffCalculationEnum } from './enums';
import { importCharges } from './import-charges';
import { uom } from './uom';

export const importTariffs = commerceSchema.table(
  'import_tariffs',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    chargeId: uuid('charge_id')
      .notNull()
      .references(() => importCharges.id, { onDelete: 'cascade' }),
    commodityCode: varchar('commodity_code', { length: 20 }),
    originCountryCode: varchar('origin_country_code', { length: 2 }),
    calculation: importTariffCalculationEnum('calculation').notNull(),
    percent: decimal('percent', { precision: 7, scale: 4 }),
    amount: bigint('amount', { mode: 'bigint' }),
    currencyCode: varchar('currency_code', { length: 3 }),
    uomId: uuid('uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    validFrom: date('valid_from', { mode: 'string' }).notNull(),
    validTo: date('valid_to', { mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_import_tariffs_from')
      .on(table.chargeId, table.commodityCode, table.originCountryCode, table.validFrom)
      .nullsNotDistinct(),
    index('idx_import_tariffs_uom').on(table.uomId),
    check('import_tariffs_commodity_code_chk', sql`${table.commodityCode} ~ '^[0-9]+$'`),
    check(
      'import_tariffs_rate_chk',
      sql`case
        when ${table.calculation} = 'PERCENT' then ${table.percent} is not null and ${table.percent} >= 0 and ${table.amount} is null
        when ${table.calculation} = 'PER_QUANTITY' then ${table.percent} is null and ${table.amount} is not null and ${table.amount} > 0
        else ${table.percent} is not null and ${table.percent} > 0 and ${table.amount} is not null and ${table.amount} > 0 end`,
    ),
    check(
      'import_tariffs_amount_chk',
      sql`(${table.amount} is null) = (${table.currencyCode} is null) and (${table.amount} is null) = (${table.uomId} is null)`,
    ),
    check('import_tariffs_validity_chk', sql`${table.validTo} is null or ${table.validTo} >= ${table.validFrom}`),
    orgIsolationPolicy(),
  ],
);

export type ImportTariff = typeof importTariffs.$inferSelect;
export type NewImportTariff = typeof importTariffs.$inferInsert;
