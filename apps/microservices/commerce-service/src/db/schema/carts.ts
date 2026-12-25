import { sql } from '@vritti/api-sdk/drizzle-orm';
import { index, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import {
  legalEntityIdColumn,
  organizationIdColumn,
  salesOrganizationIdColumn,
  salesOrgOwnedPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { parties } from './parties';

export const carts = commerceSchema.table(
  'carts',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    salesOrganizationId: salesOrganizationIdColumn().notNull(),
    distributionChannelId: uuid('distribution_channel_id').notNull(),
    legalEntityId: legalEntityIdColumn().notNull(),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'cascade' }),
    selectedSiteId: uuid('selected_site_id'),
    checkoutStartedAt: timestamp('checkout_started_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_carts_party_channel').on(table.salesOrganizationId, table.distributionChannelId, table.partyId),
    index('idx_carts_party').on(table.organizationId, table.partyId),
    index('idx_carts_abandoned').on(table.updatedAt),
    ...salesOrgOwnedPolicies({ orgWrites: true }),
  ],
);

export type Cart = typeof carts.$inferSelect;
export type NewCart = typeof carts.$inferInsert;
