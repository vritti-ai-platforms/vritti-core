import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  check,
  decimal,
  index,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  siteDocumentColumns,
  siteDocumentPolicies,
  siteStratum,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { StockTransferStatusValues, stockTransferStatusEnum } from './enums';
import { partyTaxRegistrations } from './parties';
import { paymentTerms } from './payment-terms';
import { purchasingGroups } from './purchasing-groups';
import { suppliers } from './suppliers';

export const stockTransfers = commerceSchema.table(
  'stock_transfers',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    purchasingGroupId: uuid('purchasing_group_id').references(() => purchasingGroups.id, { onDelete: 'restrict' }),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'restrict' }),
    supplyingSiteId: uuid('supplying_site_id').notNull(),
    supplyingLegalEntityId: uuid('supplying_legal_entity_id').notNull(),
    transferNumber: varchar('transfer_number', { length: 50 }).notNull(),
    status: stockTransferStatusEnum('status').notNull().default('DRAFT'),
    notes: text('notes'),
    supplyingRegistrationId: uuid('supplying_registration_id').references(() => partyTaxRegistrations.id, {
      onDelete: 'restrict',
    }),
    receivingRegistrationId: uuid('receiving_registration_id').references(() => partyTaxRegistrations.id, {
      onDelete: 'restrict',
    }),
    transferMarkupPercent: decimal('transfer_markup_percent', { precision: 5, scale: 2, mode: 'string' }),
    paymentTermId: uuid('payment_term_id').references(() => paymentTerms.id, { onDelete: 'restrict' }),
    requestedAt: timestamp('requested_at', { withTimezone: true }),
    requestedBy: uuid('requested_by'),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    cancelledBy: uuid('cancelled_by'),
    cancelReason: text('cancel_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_stock_transfers_org_transfer_number').on(table.organizationId, table.transferNumber),
    index('idx_stock_transfers_site').on(table.organizationId, table.siteId),
    index('idx_stock_transfers_supplying_site').on(table.organizationId, table.supplyingSiteId),
    index('idx_stock_transfers_purchasing_org').on(table.organizationId, table.purchasingOrganizationId),
    index('idx_stock_transfers_supplier').on(table.supplierId),
    uniqueIndex('uq_stock_transfers_open_draft')
      .on(table.organizationId, table.siteId, table.supplierId, siteStratum(table.purchasingGroupId))
      .where(sql`${table.status} = ${sql.raw(`'${StockTransferStatusValues.DRAFT}'`)}`),
    check('stock_transfers_other_site_chk', sql`${table.supplyingSiteId} <> ${table.siteId}`),
    check(
      'stock_transfers_requested_chk',
      sql`${table.status} = ${sql.raw(`'${StockTransferStatusValues.DRAFT}'`)} or ${table.status} = ${sql.raw(`'${StockTransferStatusValues.CANCELLED}'`)} or ${table.requestedAt} is not null`,
    ),
    check(
      'stock_transfers_intercompany_terms_chk',
      sql`(${table.transferMarkupPercent} is null) = (${table.paymentTermId} is null) and (${table.paymentTermId} is null or ${table.supplyingLegalEntityId} <> ${table.legalEntityId})`,
    ),
    check(
      'stock_transfers_cancelled_chk',
      sql`${table.status} <> ${sql.raw(`'${StockTransferStatusValues.CANCELLED}'`)} or (${table.cancelledAt} is not null and ${table.cancelReason} is not null)`,
    ),
    ...siteDocumentPolicies({
      purchasingOrgWrites: true,
      purchasingGroups: true,
      readByOwnerSite: table.supplyingSiteId,
      readByOwnerLegalEntity: table.supplyingLegalEntityId,
    }),
  ],
);

export type StockTransfer = typeof stockTransfers.$inferSelect;
export type NewStockTransfer = typeof stockTransfers.$inferInsert;
