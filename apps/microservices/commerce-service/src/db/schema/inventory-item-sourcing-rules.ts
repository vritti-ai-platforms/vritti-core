import { and, eq, exists, gte, inArray, isNull, lte, not, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  alias,
  boolean,
  check,
  date,
  index,
  QueryBuilder,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItems } from './inventory-items';
import { suppliers } from './suppliers';

// Holds which suppliers each site may buy each item from: preferred, allowed or blocked, each within its validity
export const inventoryItemSourcingRules = commerceSchema.table(
  'inventory_item_sourcing_rules',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    supplierId: uuid('supplier_id')
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    inventoryItemId: uuid('inventory_item_id')
      .notNull()
      .references(() => inventoryItems.id, { onDelete: 'cascade' }),
    isPreferred: boolean('is_preferred').notNull().default(false),
    isBlocked: boolean('is_blocked').notNull().default(false),
    validFrom: date('valid_from', { mode: 'string' }),
    validTo: date('valid_to', { mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    unique('uq_inventory_item_sourcing_rules').on(table.inventoryItemId, table.siteId, table.supplierId),
    uniqueIndex('uq_inventory_item_sourcing_rules_preferred')
      .on(table.inventoryItemId, table.siteId)
      .where(sql`is_preferred = true`),
    index('idx_inventory_item_sourcing_rules_site').on(table.siteId),
    index('idx_inventory_item_sourcing_rules_item').on(table.inventoryItemId),
    index('idx_inventory_item_sourcing_rules_supplier').on(table.supplierId),
    index('idx_inventory_item_sourcing_rules_le').on(table.legalEntityId),
    check(
      'inventory_item_sourcing_rules_validity_chk',
      sql`${table.validTo} IS NULL OR ${table.validFrom} IS NULL OR ${table.validTo} >= ${table.validFrom}`,
    ),
    check('inventory_item_sourcing_rules_state_chk', sql`NOT (${table.isPreferred} AND ${table.isBlocked})`),
    ...siteDocumentPolicies(),
  ],
);

export type InventoryItemSourcingRule = typeof inventoryItemSourcingRules.$inferSelect;
export type NewInventoryItemSourcingRule = typeof inventoryItemSourcingRules.$inferInsert;

type SourcingRuleValidity = { validFrom: AnyPgColumn; validTo: AnyPgColumn };

const unblockedRules = alias(inventoryItemSourcingRules, 'unblocked_sourcing_rules');

// Matches a sourcing rule in force on a day or date expression, today when none is given
export function sourcingRuleInForce(
  entries: SourcingRuleValidity = inventoryItemSourcingRules,
  onDate?: string | SQL,
): SQL {
  const day = onDate === undefined ? sql`CURRENT_DATE` : typeof onDate === 'string' ? sql`${onDate}::date` : onDate;
  return and(
    or(isNull(entries.validFrom), lte(entries.validFrom, day)),
    or(isNull(entries.validTo), gte(entries.validTo, day)),
  ) as SQL;
}

// Whether a sourcing rule is preferred and in force on a day, today when none is given
export function preferredInForce(onDate?: string): SQL {
  return and(
    eq(inventoryItemSourcingRules.isPreferred, true),
    sourcingRuleInForce(inventoryItemSourcingRules, onDate),
  ) as SQL;
}

// Counts the site's sourcing rules for the item that are in force today and not blocked
export function usableSourcingRules(inventoryItemId: AnyPgColumn, siteId: AnyPgColumn): SQL<number> {
  return sql<number>`(${new QueryBuilder()
    .select({ count: sql`count(*)::int` })
    .from(inventoryItemSourcingRules)
    .where(
      and(
        eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
        eq(inventoryItemSourcingRules.siteId, siteId),
        eq(inventoryItemSourcingRules.isBlocked, false),
        sourcingRuleInForce(),
      ),
    )})`;
}

// Whether the supplier is in the site's sourcing rules for any of the items: in force there and not blocked
export function hasSourcingRule(supplierId: AnyPgColumn | string, siteId: string, inventoryItemIds: string[]): SQL {
  return exists(
    new QueryBuilder()
      .select({ one: sql`1` })
      .from(inventoryItemSourcingRules)
      .where(
        and(
          eq(inventoryItemSourcingRules.supplierId, supplierId),
          eq(inventoryItemSourcingRules.siteId, siteId),
          inArray(inventoryItemSourcingRules.inventoryItemId, inventoryItemIds),
          eq(inventoryItemSourcingRules.isBlocked, false),
          sourcingRuleInForce(),
        ),
      ),
  );
}

// Whether the supplier is the item's preferred supplier at the site by a sourcing rule in force today
export function isPreferredSupplierAt(supplierId: AnyPgColumn, siteId: string, inventoryItemId: string): SQL {
  return exists(
    new QueryBuilder()
      .select({ one: sql`1` })
      .from(inventoryItemSourcingRules)
      .where(
        and(
          eq(inventoryItemSourcingRules.supplierId, supplierId),
          eq(inventoryItemSourcingRules.siteId, siteId),
          eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
          preferredInForce(),
        ),
      ),
  );
}

// The supplier an inventory item is preferred from at a site by a sourcing rule in force on a day, none without one
export function preferredSupplierIdAt(inventoryItemId: AnyPgColumn, siteId: AnyPgColumn, day: SQL): SQL<string | null> {
  return sql<string | null>`(${new QueryBuilder()
    .select({ supplierId: inventoryItemSourcingRules.supplierId })
    .from(inventoryItemSourcingRules)
    .where(
      and(
        eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
        eq(inventoryItemSourcingRules.siteId, siteId),
        eq(inventoryItemSourcingRules.isPreferred, true),
        sourcingRuleInForce(inventoryItemSourcingRules, day),
      ),
    )
    .limit(1)})`;
}

// Matches a supplier the site blocks for every one of the items, with no unblocked rule in force for any
export function blockedForEvery(supplierId: AnyPgColumn | string, siteId: string, inventoryItemIds: string[]): SQL {
  const unblockedForItem = new QueryBuilder()
    .select({ one: sql`1` })
    .from(unblockedRules)
    .where(
      and(
        eq(unblockedRules.supplierId, supplierId),
        eq(unblockedRules.siteId, siteId),
        eq(unblockedRules.inventoryItemId, inventoryItemSourcingRules.inventoryItemId),
        eq(unblockedRules.isBlocked, false),
        sourcingRuleInForce(unblockedRules),
      ),
    );
  const blockedItems = new QueryBuilder()
    .select({ count: sql`count(distinct ${inventoryItemSourcingRules.inventoryItemId})` })
    .from(inventoryItemSourcingRules)
    .where(
      and(
        eq(inventoryItemSourcingRules.supplierId, supplierId),
        eq(inventoryItemSourcingRules.siteId, siteId),
        inArray(inventoryItemSourcingRules.inventoryItemId, inventoryItemIds),
        eq(inventoryItemSourcingRules.isBlocked, true),
        sourcingRuleInForce(),
        not(exists(unblockedForItem)),
      ),
    );
  return sql`(${blockedItems}) = ${new Set(inventoryItemIds).size}`;
}
