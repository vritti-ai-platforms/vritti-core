import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  codeCheck,
  date,
  index,
  integer,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';

export const exchangeRateTypes = commerceSchema.table(
  'exchange_rate_types',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    // One entry for a pair of currencies serves both directions; otherwise each direction is entered and may differ
    twoWay: boolean('two_way').notNull().default(true),
    // Every rate of the type is kept against this currency and any other pair is worked out through it
    referenceCurrencyCode: varchar('reference_currency_code', { length: 3 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_exchange_rate_types_org_code').on(table.organizationId, table.code),
    uniqueIndex('uq_exchange_rate_types_org_name').on(table.organizationId, sql`lower(${table.name})`),
    codeCheck('exchange_rate_types_code_chk', table.code),
    orgIsolationPolicy(),
  ],
);

export type ExchangeRateType = typeof exchangeRateTypes.$inferSelect;
export type NewExchangeRateType = typeof exchangeRateTypes.$inferInsert;

export const exchangeRates = commerceSchema.table(
  'exchange_rates',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    rateTypeId: uuid('rate_type_id')
      .notNull()
      .references(() => exchangeRateTypes.id, { onDelete: 'restrict' }),
    fromCurrencyCode: varchar('from_currency_code', { length: 3 }).notNull(),
    toCurrencyCode: varchar('to_currency_code', { length: 3 }).notNull(),
    fromUnits: integer('from_units').notNull(),
    toUnits: integer('to_units').notNull(),
    validFrom: date('valid_from', { mode: 'string' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_exchange_rates_from').on(
      table.rateTypeId,
      table.fromCurrencyCode,
      table.toCurrencyCode,
      table.validFrom,
    ),
    index('idx_exchange_rates_org').on(table.organizationId),
    check('exchange_rates_units_chk', sql`${table.fromUnits} > 0 and ${table.toUnits} > 0`),
    check('exchange_rates_currencies_chk', sql`${table.fromCurrencyCode} <> ${table.toCurrencyCode}`),
    orgIsolationPolicy(),
  ],
);

export type ExchangeRate = typeof exchangeRates.$inferSelect;
export type NewExchangeRate = typeof exchangeRates.$inferInsert;

export const exchangeRateSettings = commerceSchema.table(
  'exchange_rate_settings',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingRateTypeId: uuid('purchasing_rate_type_id')
      .notNull()
      .references(() => exchangeRateTypes.id, { onDelete: 'restrict' }),
    salesRateTypeId: uuid('sales_rate_type_id')
      .notNull()
      .references(() => exchangeRateTypes.id, { onDelete: 'restrict' }),
    invoiceRateTypeId: uuid('invoice_rate_type_id')
      .notNull()
      .references(() => exchangeRateTypes.id, { onDelete: 'restrict' }),
    customsRateTypeId: uuid('customs_rate_type_id')
      .notNull()
      .references(() => exchangeRateTypes.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [unique('uq_exchange_rate_settings_org').on(table.organizationId), orgIsolationPolicy()],
);

export type ExchangeRateSettings = typeof exchangeRateSettings.$inferSelect;
export type NewExchangeRateSettings = typeof exchangeRateSettings.$inferInsert;

// What a document is, for picking the rate type it converts at
export const ExchangeRateUsageValues = {
  PURCHASING: 'PURCHASING',
  SALES: 'SALES',
  INVOICE: 'INVOICE',
  CUSTOMS: 'CUSTOMS',
} as const;
export type ExchangeRateUsage = (typeof ExchangeRateUsageValues)[keyof typeof ExchangeRateUsageValues];
