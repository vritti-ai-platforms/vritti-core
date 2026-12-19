import { sql } from '@vritti/api-sdk/drizzle-orm';
import { check, index, jsonb, text, timestamp, unique, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { goodsReceiptStatusEnum, transitLossBearerEnum } from './enums';
import { inboundDeliveries } from './inbound-deliveries';
import { suppliers } from './suppliers';

export const goodsReceipts = commerceSchema.table(
  'goods_receipts',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id),
    grNumber: varchar('gr_number', { length: 50 }).notNull(),
    status: goodsReceiptStatusEnum('status').notNull().default('DRAFT'),
    inboundDeliveryId: uuid('inbound_delivery_id')
      .notNull()
      .references(() => inboundDeliveries.id),
    receivedDate: timestamp('received_date', { withTimezone: true, mode: 'string' }).notNull(),
    notes: text('notes'),
    transitLossBorneBy: transitLossBearerEnum('transit_loss_borne_by'),
    writeOffReason: varchar('write_off_reason', { length: 500 }),
    metadata: jsonb('metadata').notNull().default({}),
    postedAt: timestamp('posted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    unique('uq_goods_receipts_org_gr_number').on(table.organizationId, table.grNumber),
    index('idx_goods_receipts_supplier').on(table.supplierId),
    index('idx_goods_receipts_inbound_delivery').on(table.inboundDeliveryId),
    index('idx_goods_receipts_site').on(table.organizationId, table.siteId),
    check(
      'goods_receipts_transit_loss_chk',
      sql`${table.transitLossBorneBy} IS NULL OR ${table.writeOffReason} IS NOT NULL`,
    ),
    ...siteDocumentPolicies(),
  ],
);

export type GoodsReceipt = typeof goodsReceipts.$inferSelect;
export type NewGoodsReceipt = typeof goodsReceipts.$inferInsert;
