import Decimal from '@vritti/api-sdk/decimal';
import { sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  bigint,
  boolean,
  index,
  pgPolicy,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, orgIsolationPolicy } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItemLots } from './inventory-item-lots';
import { inventoryItems } from './inventory-items';
import { requestMayAddItemMrps } from './purchasing-org-supplier-settings';
import { uom } from './uom';

export const inventoryItemMrps = commerceSchema.table(
  'inventory_item_mrps',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'cascade' }),
    uomId: uuid('uom_id')
      .notNull()
      .references(() => uom.id),
    currencyCode: varchar('currency_code', { length: 3 }).notNull(),
    amount: bigint('amount', { mode: 'bigint' }).notNull(),
    sourceLotId: uuid('source_lot_id').references((): AnyPgColumn => inventoryItemLots.id, { onDelete: 'set null' }),
    sourcedAt: timestamp('sourced_at', { withTimezone: true }),
    isCurrent: boolean('is_current').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_inventory_item_mrps_item_uom_currency_amount').on(
      table.inventoryItemId,
      table.uomId,
      table.currencyCode,
      table.amount,
    ),
    uniqueIndex('uq_inventory_item_mrps_current')
      .on(table.inventoryItemId, table.uomId, table.currencyCode)
      .where(sql`${table.isCurrent}`),
    index('idx_inventory_item_mrps_uom').on(table.uomId),
    orgIsolationPolicy(),
    // Lets a purchasing org record new MRPs only while the organization allows it
    pgPolicy('purchasing_org_insert', { as: 'restrictive', for: 'insert', withCheck: requestMayAddItemMrps() }),
  ],
);

// Keys a row naming no MRP as one value in a unique index, where NULLs would each count as distinct
export const mrpStratum = (mrpId: AnyPgColumn) => sql`coalesce(${mrpId}, '00000000-0000-0000-0000-000000000000'::uuid)`;

export type InventoryItemMrp = typeof inventoryItemMrps.$inferSelect;
export type NewInventoryItemMrp = typeof inventoryItemMrps.$inferInsert;

// An order line's MRP per primary unit, by the line's own ordered-to-primary ratio, in minor units
export function mrpPerPrimaryUnit(mrp: bigint, uomQty: number, primaryUomQty: number): Decimal {
  const amount = new Decimal(mrp.toString());
  return primaryUomQty === 0 ? amount : amount.times(uomQty).div(primaryUomQty);
}

// Whether a lot's MRP per primary unit is a minor unit or more away from what its order line ordered
export function lotMrpDiffers(lotMrp: bigint, orderedMrp: bigint, uomQty: number, primaryUomQty: number): boolean {
  return mrpPerPrimaryUnit(orderedMrp, uomQty, primaryUomQty).minus(lotMrp.toString()).abs().gte(1);
}
