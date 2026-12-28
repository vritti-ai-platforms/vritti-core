import Decimal from '@vritti/api-sdk/decimal';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  decimal,
  index,
  timestamp,
  unique,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, scopeFromOwnerPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { linePriceSourceEnum } from './enums';
import { purchaseItems } from './purchase-items';
import { purchases } from './purchases';
import { supplierQuotationItems } from './supplier-quotations';
import { suppliers } from './suppliers';
import { uom } from './uom';

export const purchaseItemAllocations = commerceSchema.table(
  'purchase_item_allocations',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    purchaseItemId: uuid('purchase_item_id')
      .notNull()
      .references(() => purchaseItems.id, { onDelete: 'cascade' }),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'restrict' }),
    supplierQuotationItemId: uuid('supplier_quotation_item_id').references(() => supplierQuotationItems.id, {
      onDelete: 'restrict',
    }),
    uomId: uuid('uom_id')
      .notNull()
      .references(() => uom.id, { onDelete: 'restrict' }),
    uomQty: decimal('uom_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    primaryUomQty: decimal('primary_uom_qty', { precision: 12, scale: 3, mode: 'number' }).notNull(),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    unitPrice: bigint('unit_price', { mode: 'bigint' }),
    contentUomId: uuid('content_uom_id').references(() => uom.id, { onDelete: 'restrict' }),
    contentUnitPrice: bigint('content_unit_price', { mode: 'bigint' }),
    isManualPrice: boolean('is_manual_price').notNull().default(false),
    priceSource: linePriceSourceEnum('price_source'),
    schemeBuyQty: decimal('scheme_buy_qty', { precision: 12, scale: 3, mode: 'number' }),
    schemeFreeQty: decimal('scheme_free_qty', { precision: 12, scale: 3, mode: 'number' }),
    hasScheme: boolean('has_scheme').notNull().default(false),
    freePrimaryQty: decimal('free_primary_qty', { precision: 12, scale: 3, mode: 'number' }).notNull().default(0),
    orderDate: date('order_date', { mode: 'string' }),
    releasedAt: timestamp('released_at', { withTimezone: true }),
    releasedBy: uuid('released_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_purchase_item_allocations_item_supplier').on(table.purchaseItemId, table.supplierId),
    index('idx_purchase_item_allocations_supplier').on(table.supplierId),
    index('idx_purchase_item_allocations_quotation_item').on(table.supplierQuotationItemId),
    check('purchase_item_allocations_qty_chk', sql`${table.uomQty} > 0 AND ${table.primaryUomQty} > 0`),
    check(
      'purchase_item_allocations_content_price_chk',
      sql`(${table.contentUomId} IS NULL) = (${table.contentUnitPrice} IS NULL) AND (${table.contentUnitPrice} IS NULL OR ${table.contentUnitPrice} > 0)`,
    ),
    check(
      'purchase_item_allocations_scheme_chk',
      sql`(${table.schemeBuyQty} IS NULL) = (${table.schemeFreeQty} IS NULL)`,
    ),
    ...scopeFromOwnerPolicies({
      owner: purchases,
      fk: table.purchaseItemId,
      through: [{ table: purchaseItems, fk: (items) => items.purchaseId }],
      ownerIs: 'purchasingOrg',
      parentPurchasingGroups: true,
    }),
  ],
);

export type PurchaseItemAllocation = typeof purchaseItemAllocations.$inferSelect;
export type NewPurchaseItemAllocation = typeof purchaseItemAllocations.$inferInsert;

// Derives the bonus (free) quantity for a slab trade scheme given the paid/ordered quantity. one free block per
// complete buyQty (9+1 on 15 → 1; on 18 → 2) Returns 0 when there is no scheme or the ratio is incomplete. Decimal keeps
// fractional quantities exact: in floats 0.3 / 0.1 is 2.999…, which would floor to one block short.
export function computeFreeQty(
  orderedQty: number,
  buyQty?: number | null,
  freeQty?: number | null,
  hasScheme?: boolean | null,
): number {
  if (!hasScheme || !buyQty || buyQty <= 0 || !freeQty || freeQty <= 0 || !orderedQty || orderedQty <= 0) return 0;
  return new Decimal(orderedQty).dividedToIntegerBy(buyQty).times(freeQty).toNumber();
}

// What an allocation covers of its item's need, in primary units: what is paid for and what its scheme brings free
export const allocationCoveredQty = sql<number>`${purchaseItemAllocations.primaryUomQty} + ${purchaseItemAllocations.freePrimaryQty}`;

// The smallest paid quantity, in the scheme's unit, whose paid plus free quantity reaches what is wanted — whole units
// unless exact (a unit that takes decimals). A slab scheme brings its free block only with each complete buy block, so
// wanting part of a free block still pays for the whole buy block before it (10+2 wanting 11 pays 10, covering 12)
export function paidQtyToCover(
  wantedQty: Decimal.Value,
  buyQty: number | null | undefined,
  freeQty: number | null | undefined,
  hasScheme: boolean | null | undefined,
  decimals = 0,
): Decimal {
  const wanted = Decimal.max(new Decimal(wantedQty), 0);
  const round = (qty: Decimal) => qty.toDecimalPlaces(decimals, Decimal.ROUND_UP);
  if (!hasScheme || !buyQty || buyQty <= 0 || !freeQty || freeQty <= 0) return round(wanted);
  const block = new Decimal(buyQty).plus(freeQty);
  const blocks = wanted.dividedToIntegerBy(block);
  const rest = wanted.minus(blocks.times(block));
  const paidForBlocks = blocks.times(buyQty);
  if (rest.isZero()) return paidForBlocks;
  return paidForBlocks.plus(rest.lte(buyQty) ? Decimal.min(round(rest), buyQty) : new Decimal(buyQty));
}
