import {
  and,
  asc,
  eq,
  exists,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  not,
  or,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import {
  type AnyPgColumn,
  alias,
  check,
  date,
  index,
  orderKeyColumn,
  QueryBuilder,
  timestamp,
  uuid,
} from '@vritti/api-sdk/drizzle-pg-core';
import { organizationIdColumn, siteDocumentColumns, siteDocumentPolicies } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { SourcingRuleValues, sourcingRuleEnum } from './enums';
import { inventoryItems } from './inventory-items';
import { suppliers } from './suppliers';

// Which suppliers each site may buy each item from over time: each rule allows or blocks one supplier for a period, one
// rule per supplier at any time. An allowed rule has a place in the item's order at the site (its sort key, an
// @vritti/api-sdk/ordering key); the first allowed supplier on a day is the preferred one, the rest its fallbacks.
// No two rules of a supplier, and no two allowed rules with one key, overlap — exclusion constraints in
// db/objects/04-sourcing-rule-timeline.sql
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
    rule: sourcingRuleEnum('rule').notNull(),
    sortKey: orderKeyColumn(),
    validFrom: date('valid_from', { mode: 'string' }),
    validTo: date('valid_to', { mode: 'string' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index('idx_inventory_item_sourcing_rules_item_site').on(table.inventoryItemId, table.siteId, table.supplierId),
    index('idx_inventory_item_sourcing_rules_site').on(table.siteId),
    index('idx_inventory_item_sourcing_rules_item').on(table.inventoryItemId),
    index('idx_inventory_item_sourcing_rules_supplier').on(table.supplierId),
    index('idx_inventory_item_sourcing_rules_le').on(table.legalEntityId),
    check(
      'inventory_item_sourcing_rules_validity_chk',
      sql`${table.validTo} IS NULL OR ${table.validFrom} IS NULL OR ${table.validTo} >= ${table.validFrom}`,
    ),
    check('inventory_item_sourcing_rules_order_chk', sql`(${table.rule} = 'ALLOWED') = (${table.sortKey} IS NOT NULL)`),
    ...siteDocumentPolicies(),
  ],
);

export type InventoryItemSourcingRule = typeof inventoryItemSourcingRules.$inferSelect;
export type NewInventoryItemSourcingRule = typeof inventoryItemSourcingRules.$inferInsert;

type SourcingRuleValidity = { validFrom: AnyPgColumn; validTo: AnyPgColumn };

const unblockedRules = alias(inventoryItemSourcingRules, 'unblocked_sourcing_rules');
const rulesAhead = alias(inventoryItemSourcingRules, 'sourcing_rules_ahead');

const dayOf = (onDate?: string | SQL) =>
  onDate === undefined ? sql`CURRENT_DATE` : typeof onDate === 'string' ? sql`${onDate}::date` : onDate;

// Matches a sourcing rule in force on a day or date expression, today when none is given
export function sourcingRuleInForce(
  entries: SourcingRuleValidity = inventoryItemSourcingRules,
  onDate?: string | SQL,
): SQL {
  const day = dayOf(onDate);
  return and(
    or(isNull(entries.validFrom), lte(entries.validFrom, day)),
    or(isNull(entries.validTo), gte(entries.validTo, day)),
  ) as SQL;
}

// Whether a sourcing rule is an allowed one in force on a day (today when none is given)
export function allowedInForce(onDate?: string | SQL): SQL {
  return and(
    eq(inventoryItemSourcingRules.rule, SourcingRuleValues.ALLOWED),
    sourcingRuleInForce(inventoryItemSourcingRules, onDate),
  ) as SQL;
}

// Whether a sourcing rule makes its supplier the item's preferred supplier at its site on a day (today when none is
// given): allowed and in force then, with no allowed rule of the item at the site ahead of it in the order that day
export function preferredInForce(onDate?: string | SQL): SQL {
  const day = dayOf(onDate);
  return and(
    allowedInForce(day),
    not(
      exists(
        new QueryBuilder()
          .select({ one: sql`1` })
          .from(rulesAhead)
          .where(
            and(
              eq(rulesAhead.inventoryItemId, inventoryItemSourcingRules.inventoryItemId),
              eq(rulesAhead.siteId, inventoryItemSourcingRules.siteId),
              eq(rulesAhead.rule, SourcingRuleValues.ALLOWED),
              sourcingRuleInForce(rulesAhead, day),
              lt(rulesAhead.sortKey, inventoryItemSourcingRules.sortKey),
            ),
          ),
      ),
    ),
  ) as SQL;
}

// Whether a rule makes the supplier the item's preferred supplier at its site today
function preferredRuleInForceFor(supplierId: AnyPgColumn, inventoryItemId: AnyPgColumn): SQL {
  return and(
    eq(inventoryItemSourcingRules.supplierId, supplierId),
    eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
    preferredInForce(),
  ) as SQL;
}

// Counts the sites where the supplier is the item's preferred supplier today
export function preferredSiteCount(supplierId: AnyPgColumn, inventoryItemId: AnyPgColumn): SQL<number> {
  return sql<number>`(${new QueryBuilder()
    .select({ count: sql`count(*)::int` })
    .from(inventoryItemSourcingRules)
    .where(preferredRuleInForceFor(supplierId, inventoryItemId))})`.mapWith(Number);
}

// Whether the supplier is the item's preferred supplier at any site today
export function isPreferredSomewhere(supplierId: AnyPgColumn, inventoryItemId: AnyPgColumn): SQL {
  return exists(
    new QueryBuilder()
      .select({ one: sql`1` })
      .from(inventoryItemSourcingRules)
      .where(preferredRuleInForceFor(supplierId, inventoryItemId)),
  );
}

// Counts the site's sourcing rules for the item that allow a supplier today
export function usableSourcingRules(inventoryItemId: AnyPgColumn, siteId: AnyPgColumn): SQL<number> {
  return sql<number>`(${new QueryBuilder()
    .select({ count: sql`count(*)::int` })
    .from(inventoryItemSourcingRules)
    .where(
      and(
        eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
        eq(inventoryItemSourcingRules.siteId, siteId),
        allowedInForce(),
      ),
    )})`;
}

// Whether the site allows the supplier today for any of the items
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
          allowedInForce(),
        ),
      ),
  );
}

// Whether the supplier is the item's preferred supplier at the site today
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

// The supplier an inventory item is preferred from at a site on a day — the first allowed one in its order — none
// without one
export function preferredSupplierIdAt(inventoryItemId: AnyPgColumn, siteId: AnyPgColumn, day: SQL): SQL<string | null> {
  return sql<string | null>`(${new QueryBuilder()
    .select({ supplierId: inventoryItemSourcingRules.supplierId })
    .from(inventoryItemSourcingRules)
    .where(
      and(
        eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
        eq(inventoryItemSourcingRules.siteId, siteId),
        allowedInForce(day),
      ),
    )
    .orderBy(asc(inventoryItemSourcingRules.sortKey))
    .limit(1)})`;
}

// Matches a supplier the site blocks for every one of the items today, allowed for none of them
export function blockedForEvery(supplierId: AnyPgColumn | string, siteId: string, inventoryItemIds: string[]): SQL {
  const allowedForItem = new QueryBuilder()
    .select({ one: sql`1` })
    .from(unblockedRules)
    .where(
      and(
        eq(unblockedRules.supplierId, supplierId),
        eq(unblockedRules.siteId, siteId),
        eq(unblockedRules.inventoryItemId, inventoryItemSourcingRules.inventoryItemId),
        eq(unblockedRules.rule, SourcingRuleValues.ALLOWED),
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
        eq(inventoryItemSourcingRules.rule, SourcingRuleValues.BLOCKED),
        sourcingRuleInForce(),
        not(exists(allowedForItem)),
      ),
    );
  return sql`(${blockedItems}) = ${new Set(inventoryItemIds).size}`;
}
