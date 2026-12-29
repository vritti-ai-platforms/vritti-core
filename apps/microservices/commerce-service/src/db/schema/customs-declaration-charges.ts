import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { customsDeclarationLines } from './customs-declaration-lines';
import { customsDeclarations } from './customs-declarations';
import { importChargeKindEnum } from './enums';
import { importCharges } from './import-charges';
import { importConsignments } from './import-consignments';

export const customsDeclarationCharges = commerceSchema.table(
  'customs_declaration_charges',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    declarationLineId: uuid('declaration_line_id')
      .notNull()
      .references(() => customsDeclarationLines.id, { onDelete: 'cascade' }),
    importChargeId: uuid('import_charge_id').references(() => importCharges.id, { onDelete: 'set null' }),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    kind: importChargeKindEnum('kind').notNull(),
    sequence: integer('sequence').notNull(),
    isRecoverable: boolean('is_recoverable').notNull(),
    base: bigint('base', { mode: 'bigint' }),
    calculatedAmount: bigint('calculated_amount', { mode: 'bigint' }),
    assessedAmount: bigint('assessed_amount', { mode: 'bigint' }),
    isAmountChanged: boolean('is_amount_changed').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_customs_declaration_charges_line_code').on(table.declarationLineId, table.code),
    index('idx_customs_declaration_charges_import_charge').on(table.importChargeId),
    check(
      'customs_declaration_charges_amount_chk',
      sql`(${table.calculatedAmount} is null or ${table.calculatedAmount} >= 0) and (${table.assessedAmount} is null or ${table.assessedAmount} >= 0)`,
    ),
    ...scopeFromOwnerPolicies({
      owner: importConsignments,
      fk: table.declarationLineId,
      ownerIs: 'siteDocument',
      through: [
        { table: customsDeclarationLines, fk: (line) => line.declarationId },
        { table: customsDeclarations, fk: (declaration) => declaration.consignmentId },
      ],
    }),
  ],
);

export type CustomsDeclarationCharge = typeof customsDeclarationCharges.$inferSelect;
export type NewCustomsDeclarationCharge = typeof customsDeclarationCharges.$inferInsert;
