import { Injectable } from '@nestjs/common';
import type { TimelineDays } from '@vritti/api-sdk/conditions';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, gte, inArray, isNull, lte, not, or, type SQL } from '@vritti/api-sdk/drizzle-orm';
import {
  type InventoryItemSourcingRule,
  inventoryItemSourcingRules,
  type NewInventoryItemSourcingRule,
  orderableAtRequestSite,
  parties,
  SourcingRuleValues,
  supplierItems,
  suppliers,
} from '@/db/schema';

export type SourcingRuleEntryRow = Pick<
  InventoryItemSourcingRule,
  'inventoryItemId' | 'rule' | 'validFrom' | 'validTo'
>;

export type AllowedSourcingRow = Pick<
  InventoryItemSourcingRule,
  'inventoryItemId' | 'supplierId' | 'sortKey' | 'validFrom' | 'validTo'
> & { supplierItemId: string; uomId: string };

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

  // Returns the given suppliers that sell the item: those with a supplier item for it
  async findSuppliersSellingItem(inventoryItemId: string, supplierIds: string[]): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ supplierId: supplierItems.supplierId })
      .from(supplierItems)
      .where(and(eq(supplierItems.inventoryItemId, inventoryItemId), inArray(supplierItems.supplierId, supplierIds)));
    return rows.map((row) => row.supplierId);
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

  // Returns the allowed rules for the items at a site with their order keys, each with its supplier's oldest supplier
  // item for the item — the unit an order through it defaults to; the caller picks the first in force on a day
  findAllowedAtSite(siteId: string, inventoryItemIds: string[]): Promise<AllowedSourcingRow[]> {
    return this.db
      .selectDistinctOn([inventoryItemSourcingRules.id], {
        inventoryItemId: inventoryItemSourcingRules.inventoryItemId,
        supplierId: inventoryItemSourcingRules.supplierId,
        sortKey: inventoryItemSourcingRules.sortKey,
        supplierItemId: supplierItems.id,
        uomId: supplierItems.uomId,
        validFrom: inventoryItemSourcingRules.validFrom,
        validTo: inventoryItemSourcingRules.validTo,
      })
      .from(inventoryItemSourcingRules)
      .innerJoin(supplierItems, supplierItemsOfRule())
      .where(
        and(
          eq(inventoryItemSourcingRules.siteId, siteId),
          inArray(inventoryItemSourcingRules.inventoryItemId, inventoryItemIds),
          eq(inventoryItemSourcingRules.rule, SourcingRuleValues.ALLOWED),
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
