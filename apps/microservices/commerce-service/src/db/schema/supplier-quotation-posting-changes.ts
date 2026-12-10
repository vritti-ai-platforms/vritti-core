import { sql } from '@vritti/api-sdk/drizzle-orm';
import { bigint, check, index, timestamp, uuid, varchar } from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { SupplierQuotationPostingChangeKindValues, supplierQuotationPostingChangeKindEnum } from './enums';
import { inventoryItemMrps } from './inventory-item-mrps';
import { supplierQuotations } from './supplier-quotations';
import { supplierItems } from './suppliers';

export const supplierQuotationPostingChanges = commerceSchema.table(
  'supplier_quotation_posting_changes',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    quotationId: uuid('quotation_id')
      .notNull()
      .references(() => supplierQuotations.id, { onDelete: 'cascade' }),
    kind: supplierQuotationPostingChangeKindEnum('kind').notNull(),
    supplierItemId: uuid('supplier_item_id').references(() => supplierItems.id, { onDelete: 'cascade' }),
    mrpId: uuid('mrp_id').references(() => inventoryItemMrps.id, { onDelete: 'cascade' }),
    previousSupplierItemCode: varchar('previous_supplier_item_code', { length: 100 }),
    supplierItemCode: varchar('supplier_item_code', { length: 100 }),
    siteId: uuid('site_id'),
    previousUnitPrice: bigint('previous_unit_price', { mode: 'bigint' }),
    previousCurrencyCode: varchar('previous_currency_code', { length: 3 }),
    unitPrice: bigint('unit_price', { mode: 'bigint' }),
    currencyCode: varchar('currency_code', { length: 3 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_supplier_quotation_posting_changes_quotation').on(table.quotationId),
    check(
      'supplier_quotation_posting_changes_kind_chk',
      sql`case ${table.kind}::text
        when ${SupplierQuotationPostingChangeKindValues.MRP_CREATED} then ${table.mrpId} is not null and ${table.supplierItemId} is null
        when ${SupplierQuotationPostingChangeKindValues.PRICE_SET} then ${table.supplierItemId} is not null
          and ${table.unitPrice} is not null and ${table.currencyCode} is not null
          and (${table.previousUnitPrice} is null) = (${table.previousCurrencyCode} is null)
        else ${table.supplierItemId} is not null and ${table.mrpId} is null
      end`,
    ),
    ...scopeFromOwnerPolicies({ owner: supplierQuotations, fk: table.quotationId, ownerIs: 'purchasingOrg' }),
  ],
);

export type SupplierQuotationPostingChange = typeof supplierQuotationPostingChanges.$inferSelect;
export type NewSupplierQuotationPostingChange = typeof supplierQuotationPostingChanges.$inferInsert;
