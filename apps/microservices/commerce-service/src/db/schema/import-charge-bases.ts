import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, index, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { importCharges } from './import-charges';

export const importChargeBases = commerceSchema.table(
  'import_charge_bases',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    chargeId: uuid('charge_id')
      .notNull()
      .references(() => importCharges.id, { onDelete: 'cascade' }),
    baseChargeId: uuid('base_charge_id')
      .notNull()
      .references(() => importCharges.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_import_charge_bases_charge_base').on(table.chargeId, table.baseChargeId),
    index('idx_import_charge_bases_base').on(table.baseChargeId),
    check('import_charge_bases_other_charge_chk', sql`${table.chargeId} <> ${table.baseChargeId}`),
    orgIsolationPolicy(),
  ],
);

export type ImportChargeBase = typeof importChargeBases.$inferSelect;
export type NewImportChargeBase = typeof importChargeBases.$inferInsert;
