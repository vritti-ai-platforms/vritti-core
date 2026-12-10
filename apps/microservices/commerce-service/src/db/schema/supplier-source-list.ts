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
import {
  organizationIdColumn,
  purchasingOrganizationIdColumn,
  siteDocumentColumns,
  siteDocumentPolicies,
} from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { inventoryItems } from './inventory-items';
import { supplierItems } from './suppliers';

// A site's source list: which supplier items the site may buy from, the preferred one first, blocked ones never, each
// within its validity
export const supplierSourceList = commerceSchema.table(
  'supplier_source_list',
  {
    id: uuid('id').primaryKey().default(sql`uuidv7()`),
    organizationId: organizationIdColumn(),
    ...siteDocumentColumns(),
    purchasingOrganizationId: purchasingOrganizationIdColumn().notNull(),
    supplierItemId: uuid('supplier_item_id')
      .notNull()
      .references(() => supplierItems.id, { onDelete: 'cascade' }),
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
    unique('uq_supplier_source_list').on(table.supplierItemId, table.siteId),
    uniqueIndex('uq_supplier_source_list_preferred')
      .on(table.inventoryItemId, table.siteId)
      .where(sql`is_preferred = true`),
    index('idx_supplier_source_list_site').on(table.siteId),
    index('idx_supplier_source_list_item').on(table.inventoryItemId),
    index('idx_supplier_source_list_le').on(table.legalEntityId),
    index('idx_supplier_source_list_purchasing_org').on(table.purchasingOrganizationId),
    check(
      'supplier_source_list_validity_chk',
      sql`${table.validTo} IS NULL OR ${table.validFrom} IS NULL OR ${table.validTo} >= ${table.validFrom}`,
    ),
    ...siteDocumentPolicies({ purchasingOrgWritesOnly: true }),
  ],
);

export type SupplierSourceListEntry = typeof supplierSourceList.$inferSelect;
export type NewSupplierSourceListEntry = typeof supplierSourceList.$inferInsert;

type SourceListValidity = { validFrom: AnyPgColumn; validTo: AnyPgColumn };

const unblockedEntries = alias(supplierSourceList, 'unblocked_source_list');
const unblockedSupplierItems = alias(supplierItems, 'unblocked_supplier_items');

// Whether a source list entry is in force today: within its validity, either end open
export function sourceListInForce(entries: SourceListValidity = supplierSourceList): SQL {
  return and(
    or(isNull(entries.validFrom), lte(entries.validFrom, sql`CURRENT_DATE`)),
    or(isNull(entries.validTo), gte(entries.validTo, sql`CURRENT_DATE`)),
  ) as SQL;
}

// Counts the entries the site's source list holds for the item that are in force today and not blocked
export function usableSourceListEntries(inventoryItemId: AnyPgColumn, siteId: AnyPgColumn): SQL<number> {
  return sql<number>`(${new QueryBuilder()
    .select({ count: sql`count(*)::int` })
    .from(supplierSourceList)
    .where(
      and(
        eq(supplierSourceList.inventoryItemId, inventoryItemId),
        eq(supplierSourceList.siteId, siteId),
        eq(supplierSourceList.isBlocked, false),
        sourceListInForce(),
      ),
    )})`;
}

// Whether the supplier is on the site's source list for any of the items: in force there and not blocked
export function onSourceList(supplierId: AnyPgColumn | string, siteId: string, inventoryItemIds: string[]): SQL {
  return exists(
    new QueryBuilder()
      .select({ one: sql`1` })
      .from(supplierSourceList)
      .innerJoin(supplierItems, eq(supplierItems.id, supplierSourceList.supplierItemId))
      .where(
        and(
          eq(supplierItems.supplierId, supplierId),
          eq(supplierSourceList.siteId, siteId),
          inArray(supplierSourceList.inventoryItemId, inventoryItemIds),
          eq(supplierSourceList.isBlocked, false),
          sourceListInForce(),
        ),
      ),
  );
}

// Whether the site has blocked the supplier for every one of the items: each has an entry in force that is blocked and
// none that is not, so the supplier can supply none of them there
export function blockedForEvery(supplierId: AnyPgColumn | string, siteId: string, inventoryItemIds: string[]): SQL {
  const unblockedForItem = new QueryBuilder()
    .select({ one: sql`1` })
    .from(unblockedEntries)
    .innerJoin(unblockedSupplierItems, eq(unblockedSupplierItems.id, unblockedEntries.supplierItemId))
    .where(
      and(
        eq(unblockedSupplierItems.supplierId, supplierId),
        eq(unblockedEntries.siteId, siteId),
        eq(unblockedEntries.inventoryItemId, supplierSourceList.inventoryItemId),
        eq(unblockedEntries.isBlocked, false),
        sourceListInForce(unblockedEntries),
      ),
    );
  const blockedItems = new QueryBuilder()
    .select({ count: sql`count(distinct ${supplierSourceList.inventoryItemId})` })
    .from(supplierSourceList)
    .innerJoin(supplierItems, eq(supplierItems.id, supplierSourceList.supplierItemId))
    .where(
      and(
        eq(supplierItems.supplierId, supplierId),
        eq(supplierSourceList.siteId, siteId),
        inArray(supplierSourceList.inventoryItemId, inventoryItemIds),
        eq(supplierSourceList.isBlocked, true),
        sourceListInForce(),
        not(exists(unblockedForItem)),
      ),
    );
  return sql`(${blockedItems}) = ${new Set(inventoryItemIds).size}`;
}
