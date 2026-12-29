import { sql } from '@vritti/api-sdk/drizzle-orm';
import { index, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { importConsignments } from './import-consignments';
import { inboundDeliveryLines } from './inbound-deliveries';

export const importConsignmentLines = commerceSchema.table(
  'import_consignment_lines',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    consignmentId: uuid('consignment_id')
      .notNull()
      .references(() => importConsignments.id, { onDelete: 'cascade' }),
    inboundDeliveryLineId: uuid('inbound_delivery_line_id')
      .notNull()
      .references(() => inboundDeliveryLines.id, { onDelete: 'restrict' }),
    commodityCode: varchar('commodity_code', { length: 20 }),
    originCountryCode: varchar('origin_country_code', { length: 2 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_import_consignment_lines_delivery_line').on(table.inboundDeliveryLineId),
    index('idx_import_consignment_lines_consignment').on(table.consignmentId),
    ...scopeFromOwnerPolicies({ owner: importConsignments, fk: table.consignmentId, ownerIs: 'siteDocument' }),
  ],
);

export type ImportConsignmentLine = typeof importConsignmentLines.$inferSelect;
export type NewImportConsignmentLine = typeof importConsignmentLines.$inferInsert;
