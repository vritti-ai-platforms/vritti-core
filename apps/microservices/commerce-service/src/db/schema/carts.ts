import { sql } from '@vritti/api-sdk/drizzle-orm';
import { index, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import {
  legalEntityIdColumn,
  organizationIdColumn,
  siteIdColumn,
  workspaceScopePolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { parties } from './parties';

export const carts = commerceSchema.table(
  'carts',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    legalEntityId: legalEntityIdColumn().notNull(),
    siteId: siteIdColumn(),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'cascade' }),
    checkoutStartedAt: timestamp('checkout_started_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_carts_party_workspace')
      .on(table.organizationId, table.legalEntityId, table.siteId, table.partyId)
      .nullsNotDistinct(),
    index('idx_carts_party').on(table.organizationId, table.legalEntityId, table.siteId, table.partyId),
    index('idx_carts_abandoned').on(table.updatedAt),
    ...workspaceScopePolicies('cart_reach'),
  ],
);

export type Cart = typeof carts.$inferSelect;
export type NewCart = typeof carts.$inferInsert;
