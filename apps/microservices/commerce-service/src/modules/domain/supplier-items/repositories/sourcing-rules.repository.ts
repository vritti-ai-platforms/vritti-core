import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  and,
  asc,
  desc,
  eq,
  getColumns,
  inArray,
  notExists,
  notInArray,
  type SQL,
  sql,
} from '@vritti/api-sdk/drizzle-orm';
import { QueryBuilder } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type InventoryItemSourcingRule,
  inventoryItemSites,
  inventoryItemSourcingRules,
  inventoryItems,
  type NewInventoryItemSourcingRule,
  parties,
  readPurchasingOrgIds,
  siteRequiresSourcingRules,
  supplierItems,
  supplierPoEnrollments,
  suppliers,
  uom,
} from '@/db/schema';

export type SupplierSourcingRuleTableRow = InventoryItemSourcingRule & {
  inventoryItemName: string;
  sourcingRulesRequired: boolean | null;
  siteSourcingRulesRequired: boolean;
};

export type ItemSourcingRuleTableRow = InventoryItemSourcingRule & {
  supplierName: string;
  supplierCode: string;
  unitSymbols: string[];
};

export type SourcingRuleEntryRow = Pick<
  InventoryItemSourcingRule,
  'inventoryItemId' | 'isBlocked' | 'validFrom' | 'validTo'
>;

export type PreferredSourcingRow = Pick<
  InventoryItemSourcingRule,
  'inventoryItemId' | 'supplierId' | 'validFrom' | 'validTo'
> & { supplierItemId: string; uomId: string };

export type PreferredOfOtherRow = { id: string; supplierName: string };

type TableOptions = { where?: SQL; orderBy?: SQL[]; limit: number; offset: number };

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
      'inventoryItemId' | 'supplierId' | 'isPreferred' | 'isBlocked' | 'validFrom' | 'validTo'
    >[],
  ): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(inventoryItemSourcingRules).values(rows);
  }

  // Updates the given sourcing rules
  async updateRules(ids: string[], data: Partial<NewInventoryItemSourcingRule>): Promise<void> {
    if (ids.length === 0) return;
    await this.db.update(inventoryItemSourcingRules).set(data).where(inArray(inventoryItemSourcingRules.id, ids));
  }

  // Clears the preferred flag of the item's rules at the site, but for the given rules
  async clearPreferred(inventoryItemId: string, siteId: string, exceptIds: string[]): Promise<void> {
    await this.db
      .update(inventoryItemSourcingRules)
      .set({ isPreferred: false })
      .where(
        and(
          eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
          eq(inventoryItemSourcingRules.siteId, siteId),
          eq(inventoryItemSourcingRules.isPreferred, true),
          exceptIds.length ? notInArray(inventoryItemSourcingRules.id, exceptIds) : undefined,
        ),
      );
  }

  // Returns one page of a supplier's sourcing rules across the sites the request reads, naming each item and whether its
  // site requires sourcing rules for it
  findForSupplierTable(
    supplierId: string,
    options: TableOptions,
  ): Promise<{ result: SupplierSourcingRuleTableRow[]; count: number }> {
    const ofSupplier = eq(inventoryItemSourcingRules.supplierId, supplierId);
    return this.findAllAndCount<SupplierSourcingRuleTableRow>({
      select: {
        ...getColumns(inventoryItemSourcingRules),
        inventoryItemName: inventoryItems.name,
        sourcingRulesRequired: inventoryItemSites.sourcingRulesRequired,
        siteSourcingRulesRequired: sql<boolean>`${siteRequiresSourcingRules(inventoryItemSourcingRules.siteId)}`,
      },
      joins: [
        {
          table: inventoryItems,
          on: eq(inventoryItems.id, inventoryItemSourcingRules.inventoryItemId),
          type: 'inner',
        },
        {
          table: inventoryItemSites,
          on: and(
            eq(inventoryItemSites.inventoryItemId, inventoryItemSourcingRules.inventoryItemId),
            eq(inventoryItemSites.siteId, inventoryItemSourcingRules.siteId),
          ),
          type: 'left',
        },
      ],
      where: options.where ? and(ofSupplier, options.where) : ofSupplier,
      orderBy: options.orderBy?.length ? options.orderBy : [asc(inventoryItems.name)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns one page of an item's sourcing rules at a site, naming each supplier and the units it sells the item in
  findForItemTable(
    inventoryItemId: string,
    siteId: string,
    options: TableOptions,
  ): Promise<{ result: ItemSourcingRuleTableRow[]; count: number }> {
    const ofItemAtSite = and(
      eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
      eq(inventoryItemSourcingRules.siteId, siteId),
    ) as SQL;
    const unitSymbols = new QueryBuilder()
      .select({ symbols: sql`coalesce(array_agg(${uom.symbol} order by ${supplierItems.createdAt}), '{}')` })
      .from(supplierItems)
      .innerJoin(uom, eq(uom.id, supplierItems.uomId))
      .where(supplierItemsOfRule());
    return this.findAllAndCount<ItemSourcingRuleTableRow>({
      select: {
        ...getColumns(inventoryItemSourcingRules),
        supplierName: parties.displayName,
        supplierCode: suppliers.code,
        unitSymbols: sql<string[]>`(${unitSymbols})`,
      },
      joins: [
        { table: suppliers, on: eq(suppliers.id, inventoryItemSourcingRules.supplierId), type: 'inner' },
        { table: parties, on: eq(parties.id, suppliers.partyId), type: 'inner' },
      ],
      where: options.where ? and(ofItemAtSite, options.where) : ofItemAtSite,
      orderBy: options.orderBy?.length
        ? options.orderBy
        : [desc(inventoryItemSourcingRules.isPreferred), asc(parties.displayName)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns the given rules that are the item's at the site
  findOfItemAtSite(inventoryItemId: string, siteId: string, ids: string[]): Promise<InventoryItemSourcingRule[]> {
    return this.db
      .select()
      .from(inventoryItemSourcingRules)
      .where(
        and(
          inArray(inventoryItemSourcingRules.id, ids),
          eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
          eq(inventoryItemSourcingRules.siteId, siteId),
        ),
      );
  }

  // Returns the item's rules at the site for the given suppliers
  findOfSuppliers(
    inventoryItemId: string,
    siteId: string,
    supplierIds: string[],
  ): Promise<InventoryItemSourcingRule[]> {
    return this.db
      .select()
      .from(inventoryItemSourcingRules)
      .where(
        and(
          eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
          eq(inventoryItemSourcingRules.siteId, siteId),
          inArray(inventoryItemSourcingRules.supplierId, supplierIds),
        ),
      );
  }

  // Returns the item's preferred rule at the site of a supplier other than the given ones, naming its supplier
  findPreferredOfOthers(
    inventoryItemId: string,
    siteId: string,
    exceptSupplierIds: string[],
  ): Promise<PreferredOfOtherRow[]> {
    return this.db
      .select({ id: inventoryItemSourcingRules.id, supplierName: parties.displayName })
      .from(inventoryItemSourcingRules)
      .innerJoin(suppliers, eq(suppliers.id, inventoryItemSourcingRules.supplierId))
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .where(
        and(
          eq(inventoryItemSourcingRules.inventoryItemId, inventoryItemId),
          eq(inventoryItemSourcingRules.siteId, siteId),
          eq(inventoryItemSourcingRules.isPreferred, true),
          notInArray(inventoryItemSourcingRules.supplierId, exceptSupplierIds),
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

  // Names the given suppliers that no purchasing org serving the request's site can buy from: none of those holds an
  // active, unblocked enrollment of the supplier
  findNotOrderableAtSite(supplierIds: string[]): Promise<{ supplierName: string }[]> {
    const orderable = this.db
      .select({ one: sql`1` })
      .from(supplierPoEnrollments)
      .where(
        and(
          eq(supplierPoEnrollments.supplierId, suppliers.id),
          sql`${supplierPoEnrollments.purchasingOrganizationId} = any(${readPurchasingOrgIds()})`,
          eq(supplierPoEnrollments.isActive, true),
          eq(supplierPoEnrollments.purchasingBlocked, false),
        ),
      );
    return this.db
      .select({ supplierName: parties.displayName })
      .from(suppliers)
      .innerJoin(parties, eq(parties.id, suppliers.partyId))
      .where(and(inArray(suppliers.id, supplierIds), notExists(orderable)))
      .orderBy(asc(parties.displayName));
  }

  // Returns the supplier's rules at the site for the items, for judging each order line against them
  findForSourcing(supplierId: string, siteId: string, inventoryItemIds: string[]): Promise<SourcingRuleEntryRow[]> {
    return this.db
      .select({
        inventoryItemId: inventoryItemSourcingRules.inventoryItemId,
        isBlocked: inventoryItemSourcingRules.isBlocked,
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

  // Returns the preferred rules for the items at a site, each with its supplier's oldest supplier item for the item —
  // the unit an order through it defaults to
  findPreferredAtSite(siteId: string, inventoryItemIds: string[]): Promise<PreferredSourcingRow[]> {
    return this.db
      .selectDistinctOn([inventoryItemSourcingRules.id], {
        inventoryItemId: inventoryItemSourcingRules.inventoryItemId,
        supplierId: inventoryItemSourcingRules.supplierId,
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
          eq(inventoryItemSourcingRules.isPreferred, true),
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
