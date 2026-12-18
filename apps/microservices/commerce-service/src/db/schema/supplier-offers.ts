import { and, eq, exists, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { type AnyPgColumn, alias, QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import { currentLegalEntityId } from '@vritti/workspace-scope';
import { commerceSchema } from './commerce-schema';
import { itemUnits } from './inventory-item-uom-conversions';
import { inventoryItems } from './inventory-items';
import { parties } from './parties';
import { supplierItems, suppliers } from './suppliers';

const internalSupplier = alias(suppliers, 'internal_supplier');
const internalParty = alias(parties, 'internal_party');
const offeredItem = alias(inventoryItems, 'offered_item');

type SupplierRef = AnyPgColumn | string;
type ItemRef = AnyPgColumn | string;
// The buying site's legal entity: a value, or the request's own (a site's, in a site workspace) — NULL when unknown
type BuyerLegalEntity = SQL | string;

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

// The buying legal entity as a uuid value
function buyerValue(buyerLegalEntityId: BuyerLegalEntity): SQL {
  return typeof buyerLegalEntityId === 'string' ? sql`${buyerLegalEntityId}::uuid` : buyerLegalEntityId;
}

// Whether the supplier is one of our sites in the buying legal entity, so it supplies what its site carries
function internalToSameLegalEntity(supplierId: SupplierRef, buyerLegalEntityId: SQL): SQL {
  return exists(
    new QueryBuilder()
      .select({ one: sql`1` })
      .from(internalSupplier)
      .innerJoin(internalParty, eq(internalParty.id, internalSupplier.partyId))
      .where(
        and(
          eq(internalSupplier.id, supplierId),
          sql`${internalSupplier.supplyingSiteId} is not null`,
          sql`${internalParty.legalEntityId} = ${buyerLegalEntityId}`,
        ),
      ),
  );
}

// Whether an internal supplier's site carries the item, or any of the items, and has not blocked it, seen past the
// site's row-level security for a supplier enrolled in one of the request's purchasing orgs
// (db/objects/11-internal-supplier-carries.sql)
function siteCarries(supplierId: SupplierRef, inventoryItemId: ItemRef | string[]): SQL {
  const ids = Array.isArray(inventoryItemId)
    ? sql.join(
        inventoryItemId.map((id) => sql`${id}`),
        sql`, `,
      )
    : sql`${inventoryItemId}`;
  return sql`${sql.identifier(commerceSchema.schemaName)}.internal_supplier_carries(${supplierId}::uuid, array[${ids}]::uuid[])`;
}

// Whether the supplier has a supplier item for the item, or for any of the items
function hasSupplierItem(supplierId: SupplierRef, inventoryItemId: ItemRef | string[]): SQL {
  return exists(
    new QueryBuilder().select({ one: sql`1` }).from(supplierItems).where(supplierItemsOf(supplierId, inventoryItemId)),
  );
}

// Whether the supplier offers the item, or any of the items, to a buyer in the legal entity: one of our sites in it
// what its site carries and has not blocked, any other supplier — an outside one, or one of our sites in another legal
// entity — its supplier items; with the buyer unknown, either
export function suppliesItem(
  supplierId: SupplierRef,
  inventoryItemId: ItemRef | string[],
  buyerLegalEntityId: BuyerLegalEntity = currentLegalEntityId(),
): SQL {
  const buyer = buyerValue(buyerLegalEntityId);
  const carries = siteCarries(supplierId, inventoryItemId);
  const listed = hasSupplierItem(supplierId, inventoryItemId);
  return sql`case
    when ${internalToSameLegalEntity(supplierId, buyer)} then ${carries}
    when ${buyer} is null then ${carries} or ${listed}
    else ${listed}
  end`;
}

// Whether the supplier is one of our sites in the buying legal entity, supplying from its site with no supplier item
export function suppliesFromSite(supplierId: SupplierRef, buyerLegalEntityId: BuyerLegalEntity): SQL {
  return internalToSameLegalEntity(supplierId, buyerValue(buyerLegalEntityId));
}

// The units the supplier offers the item in to a buyer in the legal entity, as text ids, or NULL when it does not offer
// it: from its site every unit the item can use, the stock unit first; otherwise its supplier items' units
export function supplierOfferedUomIds(
  supplierId: SupplierRef,
  inventoryItemId: ItemRef,
  buyerLegalEntityId: BuyerLegalEntity = currentLegalEntityId(),
): SQL<string[] | null> {
  const buyer = buyerValue(buyerLegalEntityId);
  const units = itemUnits({ id: offeredItem.id, uomId: offeredItem.uomId }).as('offered_units');
  const supplierItemUnits = new QueryBuilder()
    .select({ uomIds: sql`array_agg(${supplierItems.uomId}::text)` })
    .from(supplierItems)
    .where(supplierItemsOf(supplierId, inventoryItemId));
  const itemUnitIds = new QueryBuilder()
    .select({
      uomIds: sql`array_prepend(${offeredItem.uomId}::text, coalesce(array_agg(DISTINCT ${units.uomId}::text) FILTER (WHERE ${units.uomId} <> ${offeredItem.uomId}), '{}'))`,
    })
    .from(offeredItem)
    .crossJoinLateral(units)
    .where(eq(offeredItem.id, inventoryItemId))
    .groupBy(offeredItem.uomId);
  const siteUnits = sql`case when ${siteCarries(supplierId, inventoryItemId)} then (${itemUnitIds}) end`;
  return sql<string[] | null>`case
    when ${internalToSameLegalEntity(supplierId, buyer)} then ${siteUnits}
    when ${buyer} is null then coalesce(${siteUnits}, (${supplierItemUnits}))
    else (${supplierItemUnits})
  end`;
}

// Whether the supplier offers the item in the unit to a buyer in the legal entity
export function offersItemInUnit(
  supplierId: SupplierRef,
  inventoryItemId: ItemRef,
  uomId: AnyPgColumn | string,
  buyerLegalEntityId: BuyerLegalEntity = currentLegalEntityId(),
): SQL {
  return sql`${uomId}::text = ANY(${supplierOfferedUomIds(supplierId, inventoryItemId, buyerLegalEntityId)})`;
}

// Whether the supplier is not the site itself: an outside supplier, or the internal supplier of another site
export function otherThanSite(siteId: string): SQL {
  return sql`${suppliers.supplyingSiteId} IS DISTINCT FROM ${siteId}::uuid`;
}
