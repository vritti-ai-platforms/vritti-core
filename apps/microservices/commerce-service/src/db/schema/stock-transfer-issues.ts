import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  bigint,
  check,
  date,
  index,
  integer,
  jsonb,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { StockTransferDocumentTypeValues, stockTransferDocumentTypeEnum } from './enums';
import { salesInvoices } from './sales-invoices';
import { stockTransfers } from './stock-transfers';

export type StockTransferAddress = {
  address: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  country: string | null;
};

export const stockTransferIssues = commerceSchema.table(
  'stock_transfer_issues',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    stockTransferId: uuid('stock_transfer_id')
      .notNull()
      .references(() => stockTransfers.id, { onDelete: 'restrict' }),
    receivingSiteId: uuid('receiving_site_id').notNull(),
    issueNumber: varchar('issue_number', { length: 50 }).notNull(),
    issueDate: date('issue_date', { mode: 'string' }).notNull(),
    documentType: stockTransferDocumentTypeEnum('document_type').notNull(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    value: bigint('value', { mode: 'bigint' }).notNull(),
    transportDocumentName: varchar('transport_document_name', { length: 100 }),
    transportDocumentNumber: varchar('transport_document_number', { length: 50 }),
    transportDocumentDate: date('transport_document_date', { mode: 'string' }),
    transportDocumentValidUntil: date('transport_document_valid_until', { mode: 'string' }),
    vehicleNumber: varchar('vehicle_number', { length: 20 }),
    transporterName: varchar('transporter_name', { length: 255 }),
    transporterId: varchar('transporter_id', { length: 50 }),
    distanceKm: integer('distance_km'),
    senderAddress: jsonb('sender_address').$type<StockTransferAddress>().notNull(),
    receiverAddress: jsonb('receiver_address').$type<StockTransferAddress>().notNull(),
    salesInvoiceId: uuid('sales_invoice_id').references(() => salesInvoices.id, { onDelete: 'restrict' }),
    postedBy: uuid('posted_by').notNull(),
    postedAt: timestamp('posted_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_stock_transfer_issues_org_issue_number').on(table.organizationId, table.issueNumber),
    index('idx_stock_transfer_issues_transfer').on(table.stockTransferId),
    index('idx_stock_transfer_issues_site').on(table.organizationId, table.siteId),
    index('idx_stock_transfer_issues_receiving_site').on(table.organizationId, table.receivingSiteId),
    index('idx_stock_transfer_issues_sales_invoice').on(table.salesInvoiceId),
    check('stock_transfer_issues_value_chk', sql`${table.value} >= 0`),
    check('stock_transfer_issues_distance_chk', sql`${table.distanceKm} is null or ${table.distanceKm} > 0`),
    check(
      'stock_transfer_issues_transport_document_chk',
      sql`(${table.transportDocumentNumber} is null) = (${table.transportDocumentName} is null) and (${table.transportDocumentNumber} is not null or (${table.transportDocumentDate} is null and ${table.transportDocumentValidUntil} is null))`,
    ),
    check(
      'stock_transfer_issues_invoice_document_chk',
      sql`${table.documentType} = ${sql.raw(`'${StockTransferDocumentTypeValues.TAX_INVOICE}'`)} or ${table.salesInvoiceId} is null`,
    ),
    ...siteDocumentPolicies({ readByOwnerSite: table.receivingSiteId, purchasingOrgReadsBy: table.receivingSiteId }),
  ],
);

export type StockTransferIssue = typeof stockTransferIssues.$inferSelect;
export type NewStockTransferIssue = typeof stockTransferIssues.$inferInsert;
