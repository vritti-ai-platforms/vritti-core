import { boolean, timestamp, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { legalEntityIdColumn, legalEntityOwnedPolicies, organizationIdColumn } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { PriceControlValues, priceControlEnum } from './enums';

export const legalEntityValuationSettings = commerceSchema.table(
  'legal_entity_valuation_settings',
  {
    legalEntityId: legalEntityIdColumn().primaryKey(),
    organizationId: organizationIdColumn(),
    defaultPriceControl: priceControlEnum('default_price_control').notNull().default(PriceControlValues.MOVING_AVERAGE),
    reportsFifo: boolean('reports_fifo').notNull().default(false),
    updatedBy: uuid('updated_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  () => [...legalEntityOwnedPolicies()],
);

export type LegalEntityValuationSettings = typeof legalEntityValuationSettings.$inferSelect;
export type NewLegalEntityValuationSettings = typeof legalEntityValuationSettings.$inferInsert;
