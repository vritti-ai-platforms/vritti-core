import { Injectable } from '@nestjs/common';
import type { TimelineDays } from '@vritti/api-sdk/conditions';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, gte, inArray, isNull, lte, not, or, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type InventoryItemSourcingRule,
  inventoryItemSourcingRules,
  inventoryItems,
  type NewInventoryItemSourcingRule,
  orderableAtRequestSite,
  parties,
  SourcingRuleValues,
  supplierItems,
  suppliers,
  suppliesFromSite,
  suppliesItem,
} from '@/db/schema';

export type SourcingRuleEntryRow = Pick<
  InventoryItemSourcingRule,
  'inventoryItemId' | 'rule' | 'validFrom' | 'validTo'
>;

export type AllowedSourcingRow = Pick<
  InventoryItemSourcingRule,
  'inventoryItemId' | 'supplierId' | 'sortKey' | 'validFrom' | 'validTo'
> & { supplierItemId: string | null; uomId: string };

// Matches the supplier items a joined sourcing rule covers: its supplier's, of its item, in every unit
export function supplierItemsOfRule(): SQL {
  return and(
    eq(supplierItems.supplierId, inventoryItemSourcingRules.supplierId),
    eq(supplierItems.inventoryItemId, inventoryItemSourcingRules.inventoryItemId),
  ) as SQL;
}

@Injectable()
export class SourcingRulesDomainRepository extends PrimaryBaseRepository<typeof inventoryItemSourcingRules> {
  constructor(database: PrimaryDatabaseService) {
    super(database, inventoryItemSourcingRules);
  }

  // Inserts sourcing rules at the request's site
  async insertRules(
    rows: Pick<
      NewInventoryItemSourcingRule,
      'inventoryItemId' | 'supplierId' | 'rule' | 'sortKey' | 'validFrom' | 'validTo'
    >[],
  ): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(inventoryItemSourcingRules).values(rows);
  }

  // Sets one sourcing rule's rule, key and period
  async updateRule(
    id: string,
    data: Pick<NewInventoryItemSourcingRule, 'rule' | 'sortKey' | 'validFrom' | 'validTo'>,
  ): Promise<void> {
    await this.db.update(inventoryItemSourcingRules).set(data).where(eq(inventoryItemSourcingRules.id, id));
  }

  // Returns every sourcing rule of the item at the site — the whole timeline its changes work on — locking them for
  // the transaction when asked, so two changes to one item's rules at a site take turns
  findOfItemAtSite(
    inventoryItemId: string,
    siteId: string,
    options: { lock?: boolean } = {},
  ): Promise<InventoryItemSourcingRule[]> {
    const query = this.db
      .select()
      .from(inventoryItemSourcingRules)
      .where(
        and(
          eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
          eq(inventoryItemSourcingRules.siteId, siteId),
        ),
      );
    return options.lock ? query.for('update') : query;
  }

  // Returns the sourcing rules of the items at the site that a timeline shows — those overlapping its window and those
  // in force on its as-of day — for every supplier, since a supplier's place is read among all of an item's rules
  findOfItemsAtSite(
    inventoryItemIds: string[],
    siteId: string,
    shown: TimelineDays,
  ): Promise<InventoryItemSourcingRule[]> {
    if (inventoryItemIds.length === 0) return Promise.resolve([]);
    const { validFrom, validTo } = inventoryItemSourcingRules;
    const overlaps = (from: string, to: string) =>
      and(or(isNull(validFrom), lte(validFrom, to)), or(isNull(validTo), gte(validTo, from)));
    return this.db
      .select()
      .from(inventoryItemSourcingRules)
      .where(
        and(
          inArray(inventoryItemSourcingRules.inventoryItemId, inventoryItemIds),
          eq(inventoryItemSourcingRules.siteId, siteId),
          or(shown.window ? overlaps(shown.window.from, shown.window.to) : undefined, overlaps(shown.asOf, shown.asOf)),
        ),
      );
  }

  // Returns the given suppliers that sell the item to the request's site: one of our sites in its legal entity carrying it,
  // any other supplier with a supplier item for it
  async findSuppliersSellingItem(inventoryItemId: string, supplierIds: string[]): Promise<string[]> {
    const rows = await this.db
      .select({ supplierId: suppliers.id })
      .from(suppliers)
      .where(and(inArray(suppliers.id, supplierIds), suppliesItem(suppliers.id, inventoryItemId)));
    return rows.map((row) => row.supplierId);
  }

  // Whether one of the given suppliers is the site itself, as an internal supplier
  isSiteAmong(siteId: string, supplierIds: string[]): Promise<boolean> {
    return this.db
      .select({ id: suppliers.id })
      .from(suppliers)
      .where(and(inArray(suppliers.id, supplierIds), eq(suppliers.supplyingSiteId, siteId)))
      .limit(1)
      .then((rows) => rows.length > 0);
  }

  // Names the given suppliers that no purchasing org serving the request's site can buy from
  findNotOrderableAtSite(supplierIds: string[]): Promise<{ supplierName: string }[]> {
    return this.db
      .select({ supplierName: parties.displayName })
      .from(suppliers)
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .where(and(inArray(suppliers.id, supplierIds), not(orderableAtRequestSite(suppliers.id))))
      .orderBy(asc(parties.displayName));
  }

  // Returns the supplier's rules at the site for the items, for judging each order line against them
  findForSourcing(supplierId: string, siteId: string, inventoryItemIds: string[]): Promise<SourcingRuleEntryRow[]> {
    return this.db
      .select({
        inventoryItemId: inventoryItemSourcingRules.inventoryItemId,
        rule: inventoryItemSourcingRules.rule,
        validFrom: inventoryItemSourcingRules.validFrom,
        validTo: inventoryItemSourcingRules.validTo,
      })
      .from(inventoryItemSourcingRules)
      .where(
        and(
          eq(inventoryItemSourcingRules.supplierId, supplierId),
          eq(inventoryItemSourcingRules.siteId, siteId),
          inArray(inventoryItemSourcingRules.inventoryItemId, inventoryItemIds),
        ),
      );
  }

  // Returns the allowed rules for the items at a site of the legal entity with their order keys, each of a supplier that
  // sells the item there: one of our sites in that legal entity in the item's stock unit (no supplier item), any other
  // supplier with its oldest supplier item for the item — the unit an order through it defaults to; the caller picks the
  // first in force on a day
  findAllowedAtSite(siteId: string, legalEntityId: string, inventoryItemIds: string[]): Promise<AllowedSourcingRow[]> {
    const fromSite = suppliesFromSite(inventoryItemSourcingRules.supplierId, legalEntityId);
    return this.db
      .selectDistinctOn([inventoryItemSourcingRules.id], {
        inventoryItemId: inventoryItemSourcingRules.inventoryItemId,
        supplierId: inventoryItemSourcingRules.supplierId,
        sortKey: inventoryItemSourcingRules.sortKey,
        supplierItemId: sql<string | null>`case when ${fromSite} then null else ${supplierItems.id} end`,
        uomId: sql<string>`case when ${fromSite} then ${inventoryItems.uomId} else ${supplierItems.uomId} end`,
        validFrom: inventoryItemSourcingRules.validFrom,
        validTo: inventoryItemSourcingRules.validTo,
      })
      .from(inventoryItemSourcingRules)
      .innerJoin(inventoryItems, eq(inventoryItems.id, inventoryItemSourcingRules.inventoryItemId))
      .leftJoin(supplierItems, supplierItemsOfRule())
      .where(
        and(
          eq(inventoryItemSourcingRules.siteId, siteId),
          inArray(inventoryItemSourcingRules.inventoryItemId, inventoryItemIds),
          eq(inventoryItemSourcingRules.rule, SourcingRuleValues.ALLOWED),
          suppliesItem(
            inventoryItemSourcingRules.supplierId,
            inventoryItemSourcingRules.inventoryItemId,
            legalEntityId,
          ),
        ),
      )
      .orderBy(inventoryItemSourcingRules.id, asc(supplierItems.createdAt));
  }

  // Deletes the given sourcing rules
  async deleteRules(ids: string[]): Promise<void> {
    if (ids.length === 0) return;
    await this.db.delete(inventoryItemSourcingRules).where(inArray(inventoryItemSourcingRules.id, ids));
  }
}
