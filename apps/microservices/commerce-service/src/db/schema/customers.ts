import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, check, index, text, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, salesOrganizationIdColumn, salesOrgOwnedPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { customerTaxLiabilityEnum } from './enums';
import { parties } from './parties';
import { paymentTerms } from './payment-terms';

export const customers = commerceSchema.table(
  'customers',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    salesOrganizationId: salesOrganizationIdColumn().notNull(),
    distributionChannelId: uuid('distribution_channel_id').notNull(),
    partyId: uuid('party_id')
      .notNull()
      .references(() => parties.id, { onDelete: 'restrict' }),
    paymentTermId: uuid('payment_term_id').references(() => paymentTerms.id, { onDelete: 'restrict' }),
    taxLiability: customerTaxLiabilityEnum('tax_liability').notNull().default('LIABLE'),
    isBlocked: boolean('is_blocked').notNull().default(false),
    blockReason: text('block_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_customers_channel_party').on(table.salesOrganizationId, table.distributionChannelId, table.partyId),
    index('idx_customers_party').on(table.partyId),
    index('idx_customers_payment_term').on(table.paymentTermId),
    check('customers_block_chk', sql`${table.isBlocked} = (${table.blockReason} is not null)`),
    ...salesOrgOwnedPolicies({ servedReads: true }),
  ],
);

export type Customer = typeof customers.$inferSelect;
export type NewCustomer = typeof customers.$inferInsert;
