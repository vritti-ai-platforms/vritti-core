import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, check, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { taxJurisdictions } from './tax-jurisdictions';

// What a state without its own threshold uses: the statutory ₹50,000, in paise
export const STATUTORY_E_WAY_BILL_THRESHOLD = { threshold: 5_000_000n, currencyCode: 'INR' } as const;

export const eWayBillThresholds = commerceSchema.table(
  'e_way_bill_thresholds',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    jurisdictionId: uuid('jurisdiction_id')
      .notNull()
      .references(() => taxJurisdictions.id, { onDelete: 'restrict' }),
    threshold: bigint('threshold', { mode: 'bigint' }).notNull(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_e_way_bill_thresholds_org_jurisdiction').on(table.organizationId, table.jurisdictionId),
    check('e_way_bill_thresholds_threshold_chk', sql`${table.threshold} > 0`),
    orgIsolationPolicy(),
  ],
);

export type EWayBillThreshold = typeof eWayBillThresholds.$inferSelect;
export type NewEWayBillThreshold = typeof eWayBillThresholds.$inferInsert;
