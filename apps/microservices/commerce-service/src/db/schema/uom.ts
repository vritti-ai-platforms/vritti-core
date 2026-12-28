import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  bigint,
  boolean,
  check,
  decimal,
  index,
  smallint,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { uomMeasures } from './uom-measures';

export const MAX_UOM_DECIMALS = 3;

export const uom = commerceSchema.table(
  'uom',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    measureId: uuid('measure_id').references(() => uomMeasures.id, { onDelete: 'restrict' }),
    name: varchar('name', { length: 50 }).notNull(),
    symbol: varchar('symbol', { length: 10 }).notNull(),
    isStandard: boolean('is_standard').notNull().default(false),
    unCode: varchar('un_code', { length: 3 }),
    baseUnitId: uuid('base_unit_id'),
    baseUomQty: bigint('base_uom_qty', { mode: 'number' }).notNull().default(1),
    uomQty: bigint('uom_qty', { mode: 'number' }).notNull().default(1),
    baseOffset: decimal('base_offset', { precision: 9, scale: 3, mode: 'number' }),
    decimals: smallint('decimals').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_uom_org_symbol').on(table.organizationId, table.symbol),
    uniqueIndex('uq_uom_org_standard').on(table.organizationId, table.unCode).where(sql`${table.isStandard}`),
    index('idx_uom_org').on(table.organizationId),
    index('idx_uom_measure').on(table.measureId),
    check('chk_uom_base_uom_qty_positive', sql`${table.baseUomQty} > 0`),
    check('chk_uom_uom_qty_positive', sql`${table.uomQty} > 0`),
    check('chk_uom_decimals', sql`${table.decimals} between 0 and ${sql.raw(String(MAX_UOM_DECIMALS))}`),
    check('chk_uom_standard_code', sql`not ${table.isStandard} or ${table.unCode} is not null`),
    check('chk_uom_offset_derived', sql`${table.baseOffset} is null or ${table.baseUnitId} is not null`),
    orgIsolationPolicy(),
  ],
);

export type Uom = typeof uom.$inferSelect;
export type NewUom = typeof uom.$inferInsert;

// The largest size a person can enter for a unit; the standard list's own sizes may be larger
export const MAX_UOM_QTY = 2147483647;
