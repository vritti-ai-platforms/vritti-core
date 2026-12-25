import { sql } from '@vritti/api-sdk/drizzle-orm';
import { codeCheck, index, integer, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { priceSearchWhatEnum, priceSearchWhoEnum } from './enums';

export const priceSearchSequences = commerceSchema.table(
  'price_search_sequences',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    code: varchar('code', { length: 50 }).notNull(),
    name: varchar('name', { length: 255 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_price_search_sequences_org_code').on(table.organizationId, table.code),
    unique('uq_price_search_sequences_org_name').on(table.organizationId, table.name),
    codeCheck('price_search_sequences_code_chk', table.code),
    orgIsolationPolicy(),
  ],
);

export type PriceSearchSequence = typeof priceSearchSequences.$inferSelect;
export type NewPriceSearchSequence = typeof priceSearchSequences.$inferInsert;

export const priceSearchSequenceSteps = commerceSchema.table(
  'price_search_sequence_steps',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    priceSearchSequenceId: uuid('price_search_sequence_id')
      .notNull()
      .references(() => priceSearchSequences.id, { onDelete: 'cascade' }),
    sortOrder: integer('sort_order').notNull(),
    who: priceSearchWhoEnum('who').notNull(),
    what: priceSearchWhatEnum('what').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_price_search_sequence_steps_sequence_key').on(table.priceSearchSequenceId, table.who, table.what),
    index('idx_price_search_sequence_steps_sequence').on(table.priceSearchSequenceId, table.sortOrder),
    orgIsolationPolicy(),
  ],
);

export type PriceSearchSequenceStep = typeof priceSearchSequenceSteps.$inferSelect;
export type NewPriceSearchSequenceStep = typeof priceSearchSequenceSteps.$inferInsert;
