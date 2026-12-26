import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  boolean,
  check,
  codeCheck,
  decimal,
  index,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { uomMeasureEnum } from './enums';

export const uomDimensions = commerceSchema.table(
  'uom_dimensions',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 100 }).notNull(),
    description: text('description'),
    isPhysical: boolean('is_physical').notNull().default(false),
    measure: uomMeasureEnum('measure'),
    measureBaseSize: decimal('measure_base_size', { precision: 18, scale: 6 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_uom_dimensions_org_code').on(table.organizationId, table.code),
    codeCheck('uom_dimensions_code_chk', table.code),
    index('idx_uom_dimensions_org').on(table.organizationId),
    uniqueIndex('uq_uom_dimensions_org_measure')
      .on(table.organizationId, table.measure)
      .where(sql`${table.measure} is not null`),
    check(
      'uom_dimensions_measure_chk',
      sql`(${table.measure} is null) = (${table.measureBaseSize} is null)
        and (${table.measure} is null or ${table.isPhysical})
        and (${table.measureBaseSize} is null or ${table.measureBaseSize} > 0)`,
    ),
    orgIsolationPolicy(),
  ],
);

export type UomDimension = typeof uomDimensions.$inferSelect;
export type NewUomDimension = typeof uomDimensions.$inferInsert;
