import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  bigint,
  boolean,
  date,
  decimal,
  index,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import {
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  purchasingOrgOwnedPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { supplierPriceSourceEnum } from './enums';
import { inventoryItemMrps } from './inventory-item-mrps';
import { supplierQuotations } from './supplier-quotations';
import { supplierItems } from './suppliers';

export const supplierItemPrices = commerceSchema.table(
  'supplier_item_prices',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    supplierItemId: uuid('supplier_item_id')
      .notNull()
      // A priced supplier item cannot be deleted: its price history is never dropped with it
      .references(() => supplierItems.id, { onDelete: 'restrict' }),
    unitPrice: bigint('unit_price', { mode: 'bigint' }).notNull(),
    // One of the supplier's currencies; each price carries its own, so a supplier can requote an item in another
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    mrpId: uuid('mrp_id').references(() => inventoryItemMrps.id, { onDelete: 'restrict' }),
    schemeBuyQty: decimal('scheme_buy_qty', { precision: 12, scale: 3, mode: 'number' }),
    schemeFreeQty: decimal('scheme_free_qty', { precision: 12, scale: 3, mode: 'number' }),
    taxInclusive: boolean('tax_inclusive').notNull().default(false),
    validFrom: date('valid_from', { mode: 'string' }).notNull(),
    validTo: date('valid_to', { mode: 'string' }),
    source: supplierPriceSourceEnum('source').notNull().default('MANUAL'),
    quotationId: uuid('quotation_id').references(() => supplierQuotations.id, { onDelete: 'restrict' }),
    note: varchar('note', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('uq_supplier_item_prices_from').on(
      table.supplierItemId,
      table.purchasingOrganizationId,
      table.validFrom,
    ),
    uniqueIndex('uq_supplier_item_prices_open')
      .on(table.supplierItemId, table.purchasingOrganizationId)
      .where(sql`${table.validTo} IS NULL`),
    index('idx_supplier_item_prices_item').on(table.supplierItemId, table.validFrom),
    index('idx_supplier_item_prices_purchasing_org').on(table.purchasingOrganizationId),
    index('idx_supplier_item_prices_mrp').on(table.mrpId),
    index('idx_supplier_item_prices_quotation').on(table.quotationId),
    ...purchasingOrgOwnedPolicies(),
  ],
);

export type SupplierItemPrice = typeof supplierItemPrices.$inferSelect;
export type NewSupplierItemPrice = typeof supplierItemPrices.$inferInsert;
