import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, boolean, check, index, jsonb, timestamp, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import type { BilledCostCategory } from './delivery-costs';
import { costCategoryEnum, costDistributionMethodEnum } from './enums';
import type { ExchangeRatio } from './exchange-ratio';
import { importConsignments } from './import-consignments';
import { suppliers } from './suppliers';

export const importConsignmentCosts = commerceSchema.table(
  'import_consignment_costs',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    consignmentId: uuid('consignment_id')
      .notNull()
      .references(() => importConsignments.id, { onDelete: 'cascade' }),
    category: costCategoryEnum('category').$type<BilledCostCategory>().notNull(),
    payeeSupplierId: uuid('payee_supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'restrict' }),
    description: varchar('description', { length: 200 }),
    amount: bigint('amount', { mode: 'bigint' }).notNull(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    exchangeRate: jsonb('exchange_ratio').$type<ExchangeRatio>().notNull(),
    distribution: costDistributionMethodEnum('distribution').notNull(),
    inCustomsValue: boolean('in_customs_value').notNull(),
    invoicedValue: bigint('invoiced_value', { mode: 'bigint' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('idx_import_consignment_costs_consignment').on(table.consignmentId),
    index('idx_import_consignment_costs_payee').on(table.payeeSupplierId),
    check('import_consignment_costs_category_chk', sql`${table.category}::text in ('FREIGHT', 'INSURANCE', 'CUSTOMS')`),
    check('import_consignment_costs_amount_chk', sql`${table.amount} > 0`),
    check(
      'import_consignment_costs_customs_value_chk',
      sql`not ${table.inCustomsValue} or ${table.category}::text <> 'CUSTOMS'`,
    ),
    check(
      'import_consignment_costs_exchange_ratio_chk',
      sql`(${table.exchangeRate}->>'fromUnits')::int > 0 and (${table.exchangeRate}->>'toUnits')::int > 0`,
    ),
    ...scopeFromOwnerPolicies({ owner: importConsignments, fk: table.consignmentId, ownerIs: 'siteDocument' }),
  ],
);

export type ImportConsignmentCost = typeof importConsignmentCosts.$inferSelect;
export type NewImportConsignmentCost = typeof importConsignmentCosts.$inferInsert;
