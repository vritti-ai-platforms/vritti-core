import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, boolean, check, index, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { customsDeclarations } from './customs-declarations';
import { importConsignmentLines } from './import-consignment-lines';
import { importConsignments } from './import-consignments';

export const customsDeclarationLines = commerceSchema.table(
  'customs_declaration_lines',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    declarationId: uuid('declaration_id')
      .notNull()
      .references(() => customsDeclarations.id, { onDelete: 'cascade' }),
    consignmentLineId: uuid('consignment_line_id')
      .notNull()
      .references(() => importConsignmentLines.id, { onDelete: 'restrict' }),
    commodityCode: varchar('commodity_code', { length: 20 }),
    originCountryCode: varchar('origin_country_code', { length: 2 }),
    calculatedValue: bigint('calculated_value', { mode: 'bigint' }),
    customsValue: bigint('customs_value', { mode: 'bigint' }),
    isValueChanged: boolean('is_value_changed').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_customs_declaration_lines').on(table.declarationId, table.consignmentLineId),
    index('idx_customs_declaration_lines_consignment_line').on(table.consignmentLineId),
    check(
      'customs_declaration_lines_value_chk',
      sql`(${table.calculatedValue} is null or ${table.calculatedValue} >= 0) and (${table.customsValue} is null or ${table.customsValue} >= 0)`,
    ),
    ...scopeFromOwnerPolicies({
      owner: importConsignments,
      fk: table.declarationId,
      ownerIs: 'siteDocument',
      through: [{ table: customsDeclarations, fk: (declaration) => declaration.consignmentId }],
    }),
  ],
);

export type CustomsDeclarationLine = typeof customsDeclarationLines.$inferSelect;
export type NewCustomsDeclarationLine = typeof customsDeclarationLines.$inferInsert;
