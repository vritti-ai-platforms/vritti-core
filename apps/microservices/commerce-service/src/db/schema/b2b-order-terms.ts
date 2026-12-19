import type { Address } from '@vritti/api-sdk/address';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import { boolean, check, decimal, integer, jsonb, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { orders } from './orders';
import { partyTaxRegistrations } from './parties';
import { paymentTerms } from './payment-terms';

export const b2bOrderTerms = commerceSchema.table(
  'b2b_order_terms',
  {
    orderId: uuid('order_id')
      .primaryKey()
      .references(() => orders.id, { onDelete: 'cascade' }),
    organizationId: organizationIdColumn(),
    purchaseOrderNumber: varchar('purchase_order_number', { length: 50 }).notNull(),
    buyerSiteId: uuid('buyer_site_id').notNull(),
    buyerLegalEntityId: uuid('buyer_legal_entity_id').notNull(),
    sellerRegistrationId: uuid('seller_registration_id').references(() => partyTaxRegistrations.id, {
      onDelete: 'restrict',
    }),
    buyerRegistrationId: uuid('buyer_registration_id').references(() => partyTaxRegistrations.id, {
      onDelete: 'restrict',
    }),
    sellerAddress: jsonb('seller_address').$type<Address>().notNull(),
    fiscalYearStartMonth: integer('fiscal_year_start_month').notNull(),
    invoiceExpected: boolean('invoice_expected').notNull(),
    transferMarkupPercent: decimal('transfer_markup_percent', { precision: 5, scale: 2, mode: 'string' }),
    paymentTermId: uuid('payment_term_id').references(() => paymentTerms.id, { onDelete: 'restrict' }),
  },
  (table) => [
    check('b2b_order_terms_fiscal_year_chk', sql`${table.fiscalYearStartMonth} between 1 and 12`),
    check(
      'b2b_order_terms_intercompany_chk',
      sql`(${table.transferMarkupPercent} is null) = (${table.paymentTermId} is null)`,
    ),
    check(
      'b2b_order_terms_invoice_chk',
      sql`not ${table.invoiceExpected} or (${table.sellerRegistrationId} is not null and ${table.buyerRegistrationId} is not null)`,
    ),
    ...scopeFromOwnerPolicies({ owner: orders, fk: table.orderId, ownerIs: 'siteDocument' }),
  ],
);

export type B2bOrderTerms = typeof b2bOrderTerms.$inferSelect;
export type NewB2bOrderTerms = typeof b2bOrderTerms.$inferInsert;
