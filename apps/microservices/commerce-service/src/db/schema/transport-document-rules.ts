import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, check, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { taxJurisdictions } from './tax-jurisdictions';

export const transportDocumentRules = commerceSchema.table(
  'transport_document_rules',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    countryCode: varchar('country_code', { length: 2 }).notNull(),
    jurisdictionId: uuid('jurisdiction_id').references(() => taxJurisdictions.id, { onDelete: 'restrict' }),
    documentName: varchar('document_name', { length: 100 }).notNull(),
    threshold: bigint('threshold', { mode: 'bigint' }).notNull(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_transport_document_rules_org_jurisdiction')
      .on(table.organizationId, table.countryCode, table.jurisdictionId)
      .nullsNotDistinct(),
    check('transport_document_rules_threshold_chk', sql`${table.threshold} >= 0`),
    orgIsolationPolicy(),
  ],
);

export type TransportDocumentRule = typeof transportDocumentRules.$inferSelect;
export type NewTransportDocumentRule = typeof transportDocumentRules.$inferInsert;
