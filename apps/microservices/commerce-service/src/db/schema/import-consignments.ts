import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, date, index, text, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { importConsignmentStatusEnum, importDeliveryTermsEnum } from './enums';

export const importConsignments = commerceSchema.table(
  'import_consignments',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    consignmentNumber: varchar('consignment_number', { length: 50 }).notNull(),
    status: importConsignmentStatusEnum('status').notNull().default('PLANNED'),
    countryCode: varchar('country_code', { length: 2 }).notNull(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    deliveryTerms: importDeliveryTermsEnum('delivery_terms').notNull(),
    deliveryTermsPlace: varchar('delivery_terms_place', { length: 100 }),
    transportDocumentNumber: varchar('transport_document_number', { length: 100 }),
    expectedArrivalDate: date('expected_arrival_date', { mode: 'string' }).notNull(),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_import_consignments_org_number').on(table.organizationId, table.consignmentNumber),
    index('idx_import_consignments_site').on(table.organizationId, table.siteId),
    check('import_consignments_country_chk', sql`${table.countryCode} ~ '^[A-Z]{2}$'`),
    ...siteDocumentPolicies(),
  ],
);

export type ImportConsignment = typeof importConsignments.$inferSelect;
export type NewImportConsignment = typeof importConsignments.$inferInsert;
