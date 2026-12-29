import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, decimal, index, timestamp, unique, uuid } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import type { BilledCostCategory } from './delivery-costs';
import { costCategoryEnum } from './enums';
import { goodsReceiptItems } from './goods-receipt-items';
import { importConsignmentCosts } from './import-consignment-costs';
import { importConsignmentLines } from './import-consignment-lines';
import { importConsignments } from './import-consignments';

export const importLandedCosts = commerceSchema.table(
  'import_landed_costs',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    consignmentLineId: uuid('consignment_line_id')
      .notNull()
      .references(() => importConsignmentLines.id, { onDelete: 'restrict' }),
    goodsReceiptItemId: uuid('goods_receipt_item_id')
      .notNull()
      .references(() => goodsReceiptItems.id, { onDelete: 'restrict' }),
    consignmentCostId: uuid('consignment_cost_id').references(() => importConsignmentCosts.id, {
      onDelete: 'restrict',
    }),
    category: costCategoryEnum('category').$type<BilledCostCategory>().notNull(),
    quantity: decimal('quantity', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    stockValue: bigint('stock_value', { mode: 'bigint' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_import_landed_costs_receipt_cost')
      .on(table.goodsReceiptItemId, table.consignmentCostId)
      .nullsNotDistinct(),
    index('idx_import_landed_costs_line').on(table.consignmentLineId),
    index('idx_import_landed_costs_cost').on(table.consignmentCostId),
    ...scopeFromOwnerPolicies({
      owner: importConsignments,
      fk: table.consignmentLineId,
      ownerIs: 'siteDocument',
      through: [{ table: importConsignmentLines, fk: (line) => line.consignmentId }],
    }),
  ],
);

export type ImportLandedCost = typeof importLandedCosts.$inferSelect;
export type NewImportLandedCost = typeof importLandedCosts.$inferInsert;
