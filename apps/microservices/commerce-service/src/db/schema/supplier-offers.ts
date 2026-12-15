import { and, eq, exists, inArray, ne, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, alias, QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import { SiteItemStatusValues } from './enums';
import { inventoryItemSites } from './inventory-item-sites';
import { itemUnits } from './inventory-item-uom-conversions';
import { inventoryItems } from './inventory-items';
import { supplierItems, suppliers } from './suppliers';

const offeringSupplier = alias(suppliers, 'offering_supplier');
const offeredSiteItem = alias(inventoryItemSites, 'offered_site_item');
const offeredItem = alias(inventoryItems, 'offered_item');

type SupplierRef = AnyPgColumn | string;
type ItemRef = AnyPgColumn | string;

// Matches the column against one item or any of several
function itemMatches(column: AnyPgColumn, inventoryItemId: ItemRef | string[]): SQL {
  return Array.isArray(inventoryItemId) ? inArray(column, inventoryItemId) : eq(column, inventoryItemId);
}

// The supplier items of the supplier for the item or items
function supplierItemsOf(supplierId: SupplierRef, inventoryItemId: ItemRef | string[]): SQL {
  return and(
    eq(supplierItems.supplierId, supplierId),
    itemMatches(supplierItems.inventoryItemId, inventoryItemId),
  ) as SQL;
}

// The site items an internal supplier's site carries and has not blocked, for the item or items
function supplyingSiteItemsOf(supplierId: SupplierRef, inventoryItemId: ItemRef | string[]): SQL {
  return and(eq(offeringSupplier.id, supplierId), itemMatches(offeredSiteItem.inventoryItemId, inventoryItemId)) as SQL;
}

// Joins an internal supplier to the unblocked items of its site
function supplyingSiteItems() {
  return and(
    eq(offeredSiteItem.siteId, offeringSupplier.supplyingSiteId),
    ne(offeredSiteItem.status, SiteItemStatusValues.BLOCKED),
  ) as SQL;
}

// Whether the supplier offers the item, or any of the items: an outside supplier one of its supplier items, an internal
// supplier (one of our sites) an item its site carries and has not blocked
export function suppliesItem(supplierId: SupplierRef, inventoryItemId: ItemRef | string[]): SQL {
  return or(
    exists(
      new QueryBuilder()
        .select({ one: sql`1` })
        .from(supplierItems)
        .where(supplierItemsOf(supplierId, inventoryItemId)),
    ),
    exists(
      new QueryBuilder()
        .select({ one: sql`1` })
        .from(offeringSupplier)
        .innerJoin(offeredSiteItem, supplyingSiteItems())
        .where(supplyingSiteItemsOf(supplierId, inventoryItemId)),
    ),
  ) as SQL;
}

// The units the supplier offers the item in, as text ids — an internal supplier's with the item's stock unit first — or
// NULL when it does not offer the item
export function supplierOfferedUomIds(supplierId: SupplierRef, inventoryItemId: ItemRef): SQL<string[] | null> {
  const units = itemUnits({ id: offeredItem.id, uomId: offeredItem.uomId }).as('offered_units');
  const supplierItemUnits = new QueryBuilder()
    .select({ uomIds: sql`array_agg(${supplierItems.uomId}::text)` })
    .from(supplierItems)
    .where(supplierItemsOf(supplierId, inventoryItemId));
  const supplyingSiteUnits = new QueryBuilder()
    .select({
      uomIds: sql`array_prepend(${offeredItem.uomId}::text, coalesce(array_agg(DISTINCT ${units.uomId}::text) FILTER (WHERE ${units.uomId} <> ${offeredItem.uomId}), '{}'))`,
    })
    .from(offeringSupplier)
    .innerJoin(offeredSiteItem, supplyingSiteItems())
    .innerJoin(offeredItem, eq(offeredItem.id, offeredSiteItem.inventoryItemId))
    .crossJoinLateral(units)
    .where(supplyingSiteItemsOf(supplierId, inventoryItemId))
    .groupBy(offeredItem.uomId);
  return sql<string[] | null>`coalesce((${supplierItemUnits}), (${supplyingSiteUnits}))`;
}

// Whether the supplier offers the item in the unit
export function offersItemInUnit(supplierId: SupplierRef, inventoryItemId: ItemRef, uomId: AnyPgColumn | string): SQL {
  return sql`${uomId}::text = ANY(${supplierOfferedUomIds(supplierId, inventoryItemId)})`;
}

// Whether the supplier is not the site itself: an outside supplier, or the internal supplier of another site
export function otherThanSite(siteId: string): SQL {
  return sql`${suppliers.supplyingSiteId} IS DISTINCT FROM ${siteId}::uuid`;
}
