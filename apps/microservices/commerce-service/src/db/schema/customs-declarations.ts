import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  check,
  date,
  index,
  jsonb,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { customsDeclarationStatusEnum, customsDutyPayerEnum } from './enums';
import type { ExchangeRatio } from './exchange-ratio';
import { importConsignments } from './import-consignments';
import { suppliers } from './suppliers';

export const customsDeclarations = commerceSchema.table(
  'customs_declarations',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    consignmentId: uuid('consignment_id')
      .notNull()
      .references(() => importConsignments.id, { onDelete: 'cascade' }),
    amendsId: uuid('amends_id').references((): AnyPgColumn => customsDeclarations.id, { onDelete: 'restrict' }),
    status: customsDeclarationStatusEnum('status').notNull().default('DRAFT'),
    declarationNumber: varchar('declaration_number', { length: 100 }).notNull(),
    declarationDate: date('declaration_date', { mode: 'string' }).notNull(),
    conversionRates: jsonb('conversion_ratios').$type<Record<string, ExchangeRatio>>().notNull().default({}),
    paidBy: customsDutyPayerEnum('paid_by').notNull(),
    agentSupplierId: uuid('agent_supplier_id').references(() => suppliers.id, { onDelete: 'restrict' }),
    paidOn: date('paid_on', { mode: 'string' }),
    paymentReference: varchar('payment_reference', { length: 100 }),
    notes: text('notes'),
    postedBy: uuid('posted_by'),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('idx_customs_declarations_consignment').on(table.consignmentId),
    index('idx_customs_declarations_amends').on(table.amendsId),
    index('idx_customs_declarations_agent').on(table.agentSupplierId),
    uniqueIndex('uq_customs_declarations_draft').on(table.consignmentId).where(sql`${table.status} = 'DRAFT'`),
    uniqueIndex('uq_customs_declarations_posted').on(table.consignmentId).where(sql`${table.status} = 'POSTED'`),
    check('customs_declarations_agent_chk', sql`(${table.paidBy} = 'AGENT') = (${table.agentSupplierId} is not null)`),
    check(
      'customs_declarations_payment_chk',
      sql`${table.paidOn} is null or (${table.paidBy} = 'IMPORTER' and ${table.status} <> 'DRAFT')`,
    ),
    check('customs_declarations_posted_chk', sql`(${table.status} = 'DRAFT') = (${table.postedAt} is null)`),
    ...scopeFromOwnerPolicies({ owner: importConsignments, fk: table.consignmentId, ownerIs: 'siteDocument' }),
  ],
);

export type CustomsDeclaration = typeof customsDeclarations.$inferSelect;
export type NewCustomsDeclaration = typeof customsDeclarations.$inferInsert;
