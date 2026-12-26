import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, check, codeCheck, index, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import {
  priceCalculationEnum,
  priceElementKindEnum,
  priceElementSourceEnum,
  priceScaleBasisEnum,
  priceScaleTypeEnum,
} from './enums';
import { priceSearchSequences } from './price-search-sequences';

export const priceElements = commerceSchema.table(
  'price_elements',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    kind: priceElementKindEnum('kind').notNull(),
    source: priceElementSourceEnum('source').notNull(),
    calculation: priceCalculationEnum('calculation').notNull(),
    scaleBasis: priceScaleBasisEnum('scale_basis').notNull().default('NONE'),
    scaleType: priceScaleTypeEnum('scale_type'),
    priceSearchSequenceId: uuid('price_search_sequence_id').references(() => priceSearchSequences.id, {
      onDelete: 'restrict',
    }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_price_elements_org_code').on(table.organizationId, table.code),
    unique('uq_price_elements_org_name').on(table.organizationId, table.name),
    codeCheck('price_elements_code_chk', table.code),
    check(
      'price_elements_source_calculation_chk',
      sql`${table.source}::text = 'RECORD'
        or (${table.source}::text = 'TAX_RULES' and ${table.calculation}::text in ('PERCENT', 'PERCENT_INCLUDED'))
        or (${table.source}::text in ('MRP', 'COST') and ${table.calculation}::text = 'AMOUNT_PER_UNIT')`,
    ),
    check(
      'price_elements_included_tax_chk',
      sql`${table.calculation}::text <> 'PERCENT_INCLUDED' or ${table.kind}::text = 'TAX'`,
    ),
    check(
      'price_elements_source_kind_chk',
      sql`${table.source}::text = 'RECORD'
        or (${table.source}::text = 'TAX_RULES' and ${table.kind}::text = 'TAX')
        or (${table.source}::text in ('MRP', 'COST') and ${table.kind}::text = 'PRICE')`,
    ),
    check(
      'price_elements_sequence_chk',
      sql`(${table.source} = 'RECORD') = (${table.priceSearchSequenceId} is not null)`,
    ),
    check('price_elements_scale_basis_chk', sql`${table.scaleBasis} = 'NONE' or ${table.source} = 'RECORD'`),
    check('price_elements_scale_type_chk', sql`${table.scaleType} is null or ${table.scaleBasis} <> 'NONE'`),
    index('idx_price_elements_sequence').on(table.priceSearchSequenceId),
    orgIsolationPolicy(),
  ],
);

export type PriceElement = typeof priceElements.$inferSelect;
export type NewPriceElement = typeof priceElements.$inferInsert;
