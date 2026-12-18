import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, getColumns, inArray, not, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import type { PgTable } from '@vritti/api-sdk/drizzle-pg-core';
import { ConflictException } from '@vritti/api-sdk/exceptions';
import { computedAdditional, type SelectPageOptions } from '@vritti/api-sdk/select';
import {
  catalogListings,
  type InventoryItemMrp,
  inventoryItemMrps,
  inventoryItems,
  itemMrpOnQuotation,
  itemUnits,
  offeringBom,
  quotationCurrencyCode,
  rowIsReferenced,
  uom,
} from '@/db/schema';

export type InventoryItemMrpWithUom = InventoryItemMrp & { uomSymbol: string };

export type CurrentMrpRow = Pick<InventoryItemMrp, 'id' | 'inventoryItemId' | 'uomId'>;

@Injectable()
export class InventoryItemMrpsDomainRepository extends PrimaryBaseRepository<typeof inventoryItemMrps> {
  constructor(database: PrimaryDatabaseService) {
    super(database, inventoryItemMrps);
  }

  // An inventory item's MRP options, narrowed to one unit and one currency when the picker names them
  findForItemSelectOptions(
    page: SelectPageOptions,
    filters: { inventoryItemId: string; uomId?: string; currencyCode?: string },
  ) {
    const conditions: SQL[] = [eq(inventoryItemMrps.inventoryItemId, filters.inventoryItemId)];
    if (filters.uomId) conditions.push(eq(inventoryItemMrps.uomId, filters.uomId));
    if (filters.currencyCode) conditions.push(eq(inventoryItemMrps.currencyCode, filters.currencyCode));
    return this.findForSelect({ ...this.mrpSelect(page), conditions });
  }

  // An item's MRP options in one unit and the quotation's currency that the quotation has no line for
  findForQuotationSelectOptions(
    page: SelectPageOptions,
    filters: { quotationId: string; inventoryItemId: string; uomId: string },
  ) {
    return this.findForSelect({
      ...this.mrpSelect(page),
      conditions: [
        eq(inventoryItemMrps.inventoryItemId, filters.inventoryItemId),
        eq(inventoryItemMrps.uomId, filters.uomId),
        eq(inventoryItemMrps.currencyCode, quotationCurrencyCode(filters.quotationId)),
        not(itemMrpOnQuotation(filters.quotationId)),
      ],
    });
  }

  // The MRPs a variant could be listed at: the recorded prices of whatever its bill of materials draws on,
  // narrowed to one currency when the caller is pricing in one — a listing keyed to an MRP must be priced
  // in that MRP's currency, so offering the others only leads to a refusal
  findForVariantSelectOptions(
    page: SelectPageOptions,
    filters: { variantId: string; currencyCode?: string; catalogId?: string },
  ) {
    const conditions: SQL[] = [
      // EXISTS rather than a join to offering_bom: a variant may draw on one item several times, and a
      // join would then offer the same printed price once per BOM line
      sql`exists (
        select 1 from ${offeringBom}
        where ${offeringBom.inventoryItemId} = ${inventoryItemMrps.inventoryItemId}
          and ${offeringBom.variantId} = ${filters.variantId}
      )`,
    ];
    if (filters.currencyCode) conditions.push(eq(inventoryItemMrps.currencyCode, filters.currencyCode));
    // The same variant may be listed once per MRP but never twice at one, so a taken MRP is not offered
    if (filters.catalogId) {
      conditions.push(
        sql`not exists (
        select 1 from ${catalogListings}
        where ${catalogListings.inventoryItemMrpId} = ${inventoryItemMrps.id}
          and ${catalogListings.offeringVariantId} = ${filters.variantId}
          and ${catalogListings.catalogId} = ${filters.catalogId}
      )`,
      );
    }
    return this.findForSelect({ ...this.mrpSelect(page), conditions });
  }

  // Records an MRP observed at goods receipt and makes it current, keeping every prior amount
  async upsert(
    inventoryItemId: string,
    uomId: string,
    currencyCode: string,
    amount: bigint,
    sourceLotId: string | null,
  ): Promise<InventoryItemMrp> {
    return this.transaction(async () => {
      await this.clearCurrent(inventoryItemId, uomId, currencyCode);
      const [row] = (await this.db
        .insert(inventoryItemMrps)
        .values({ inventoryItemId, uomId, currencyCode, amount, sourceLotId, sourcedAt: new Date(), isCurrent: true })
        .onConflictDoUpdate({
          target: [
            inventoryItemMrps.inventoryItemId,
            inventoryItemMrps.uomId,
            inventoryItemMrps.currencyCode,
            inventoryItemMrps.amount,
          ],
          set: { sourceLotId, sourcedAt: new Date(), isCurrent: true },
        })
        .returning()) as InventoryItemMrp[];
      return row;
    });
  }

  // Returns the MRP for the exact (item, uom, currency, amount), recording it first when it is new; the current MRP of
  // the triple is left as it is
  async findOrInsert(
    inventoryItemId: string,
    uomId: string,
    currencyCode: string,
    amount: bigint,
  ): Promise<InventoryItemMrp> {
    return (await this.findOrInsertNoting(inventoryItemId, uomId, currencyCode, amount)).mrp;
  }

  // Records an MRP unless an equal one exists; returns the MRP and whether this call recorded it. An existing one is read
  // first: the insert policy checks an ON CONFLICT DO NOTHING row too, refusing a purchasing org barred from new MRPs
  async findOrInsertNoting(
    inventoryItemId: string,
    uomId: string,
    currencyCode: string,
    amount: bigint,
  ): Promise<{ mrp: InventoryItemMrp; inserted: boolean }> {
    const found = await this.findByAmount(inventoryItemId, uomId, currencyCode, amount);
    if (found) return { mrp: found, inserted: false };
    const [inserted] = await this.db
      .insert(inventoryItemMrps)
      .values({ inventoryItemId, uomId, currencyCode, amount })
      .onConflictDoNothing({
        target: [
          inventoryItemMrps.inventoryItemId,
          inventoryItemMrps.uomId,
          inventoryItemMrps.currencyCode,
          inventoryItemMrps.amount,
        ],
      })
      .returning();
    if (inserted) return { mrp: inserted as InventoryItemMrp, inserted: true };
    const existing = await this.findByAmount(inventoryItemId, uomId, currencyCode, amount);
    return { mrp: existing as InventoryItemMrp, inserted: false };
  }

  // Returns the item's MRP of this amount in the unit and currency, or undefined when it has none
  async findByAmount(
    inventoryItemId: string,
    uomId: string,
    currencyCode: string,
    amount: bigint,
  ): Promise<InventoryItemMrp | undefined> {
    const [row] = await this.db
      .select()
      .from(inventoryItemMrps)
      .where(
        and(
          eq(inventoryItemMrps.inventoryItemId, inventoryItemId),
          eq(inventoryItemMrps.uomId, uomId),
          eq(inventoryItemMrps.currencyCode, currencyCode),
          eq(inventoryItemMrps.amount, amount),
        ),
      )
      .limit(1);
    return row as InventoryItemMrp | undefined;
  }

  // Promotes one MRP to current for its (item, uom, currency) triple; returns undefined when no row matches
  async setCurrent(id: string): Promise<InventoryItemMrp | undefined> {
    return this.transaction(async () => {
      const target = await this.model.findFirst({ where: { id } });
      if (!target) return undefined;
      await this.clearCurrent(target.inventoryItemId, target.uomId, target.currencyCode);
      const [row] = (await this.db
        .update(inventoryItemMrps)
        .set({ isCurrent: true })
        .where(eq(inventoryItemMrps.id, id))
        .returning()) as InventoryItemMrp[];
      return row;
    });
  }

  // Returns the current MRP of each of the items in the currency, in every unit it has one
  findCurrentOfItems(inventoryItemIds: string[], currencyCode: string): Promise<CurrentMrpRow[]> {
    if (inventoryItemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        id: inventoryItemMrps.id,
        inventoryItemId: inventoryItemMrps.inventoryItemId,
        uomId: inventoryItemMrps.uomId,
      })
      .from(inventoryItemMrps)
      .where(
        and(
          inArray(inventoryItemMrps.inventoryItemId, inventoryItemIds),
          eq(inventoryItemMrps.currencyCode, currencyCode),
          eq(inventoryItemMrps.isCurrent, true),
        ),
      );
  }

  // Counts the MRPs recorded for an (item, uom, currency) triple
  async countForTriple(inventoryItemId: string, uomId: string, currencyCode: string): Promise<number> {
    const [row] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(inventoryItemMrps)
      .where(
        and(
          eq(inventoryItemMrps.inventoryItemId, inventoryItemId),
          eq(inventoryItemMrps.uomId, uomId),
          eq(inventoryItemMrps.currencyCode, currencyCode),
        ),
      );
    return row?.n ?? 0;
  }

  // The partial unique index permits one current row per triple, so the old one is cleared first
  private async clearCurrent(inventoryItemId: string, uomId: string, currencyCode: string): Promise<void> {
    await this.db
      .update(inventoryItemMrps)
      .set({ isCurrent: false })
      .where(
        and(
          eq(inventoryItemMrps.inventoryItemId, inventoryItemId),
          eq(inventoryItemMrps.uomId, uomId),
          eq(inventoryItemMrps.currencyCode, currencyCode),
          eq(inventoryItemMrps.isCurrent, true),
        ),
      );
  }

  // Inserts a new MRP row for an (item, uom, currency) triple; the unique constraint surfaces conflicts
  // Throws when the item already records this amount in the unit and currency
  async assertAmountFree(inventoryItemId: string, uomId: string, currencyCode: string, amount: bigint): Promise<void> {
    const taken = await this.exists(
      and(
        eq(inventoryItemMrps.inventoryItemId, inventoryItemId),
        eq(inventoryItemMrps.uomId, uomId),
        eq(inventoryItemMrps.currencyCode, currencyCode),
        eq(inventoryItemMrps.amount, amount),
      ) as SQL,
    );
    if (taken) {
      throw new ConflictException({
        label: 'Duplicate MRP',
        detail: 'This unit, currency and amount is already recorded — set it current instead.',
      });
    }
  }

  async createMrp(
    inventoryItemId: string,
    uomId: string,
    currencyCode: string,
    amount: bigint,
  ): Promise<InventoryItemMrp> {
    const [row] = (await this.db
      .insert(inventoryItemMrps)
      .values({ inventoryItemId, uomId, currencyCode, amount, sourceLotId: null, sourcedAt: new Date() })
      .returning()) as InventoryItemMrp[];
    return row;
  }

  // Updates an existing MRP row's amount by id; returns undefined when no row matches
  async updateAmount(id: string, amount: bigint): Promise<InventoryItemMrp | undefined> {
    const [row] = (await this.db
      .update(inventoryItemMrps)
      .set({ amount })
      .where(eq(inventoryItemMrps.id, id))
      .returning()) as InventoryItemMrp[];
    return row;
  }

  // Deletes an MRP row by id; returns the deleted row or undefined when none matched
  // Deletes an MRP that is not the item's current one and that no other row points at, the ignored tables' aside; whether
  // it did
  async deleteUnreferenced(id: string, ignored: PgTable[]): Promise<boolean> {
    const rows = await this.db
      .delete(inventoryItemMrps)
      .where(
        and(
          eq(inventoryItemMrps.id, id),
          eq(inventoryItemMrps.isCurrent, false),
          not(rowIsReferenced(inventoryItemMrps, inventoryItemMrps.id, ignored)),
        ),
      )
      .returning({ id: inventoryItemMrps.id });
    return rows.length > 0;
  }

  async deleteOne(id: string): Promise<InventoryItemMrp | undefined> {
    const [row] = (await this.db
      .delete(inventoryItemMrps)
      .where(eq(inventoryItemMrps.id, id))
      .returning()) as InventoryItemMrp[];
    return row;
  }

  // One MRP with its unit's symbol, read back after it is written
  async findByIdWithUom(id: string): Promise<InventoryItemMrpWithUom> {
    const [row] = await this.db
      .select({ ...getColumns(inventoryItemMrps), uomSymbol: uom.symbol })
      .from(inventoryItemMrps)
      .innerJoin(uom, eq(uom.id, inventoryItemMrps.uomId))
      .where(eq(inventoryItemMrps.id, id));
    return row;
  }

  // One item's MRPs with their unit's symbol for the data table — filtered, sorted and paged by the table's own state
  findForTable(
    inventoryItemId: string,
    options: { where?: SQL; orderBy: SQL[]; limit: number; offset: number },
  ): Promise<{ result: InventoryItemMrpWithUom[]; count: number }> {
    return this.findAllAndCount<InventoryItemMrpWithUom>({
      select: { ...getColumns(inventoryItemMrps), uomSymbol: uom.symbol },
      joins: [{ table: uom, on: eq(uom.id, inventoryItemMrps.uomId), type: 'inner' }],
      where: and(eq(inventoryItemMrps.inventoryItemId, inventoryItemId), options.where),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Returns whether the unit is one the item can use: its stock unit's group, its own conversions and their groups
  async isItemUnit(inventoryItemId: string, uomId: string): Promise<boolean> {
    const units = itemUnits().as('item_units');
    const [row] = await this.db
      .select({ uomId: units.uomId })
      .from(inventoryItems)
      .crossJoinLateral(units)
      .where(and(eq(inventoryItems.id, inventoryItemId), eq(units.uomId, uomId)))
      .limit(1);
    return row !== undefined;
  }

  // What every MRP picker lists by: the MRP's amount in minor units, whether it is the one printed now, and its
  // currency and unit; amountLabel, the amount read in its currency per its unit, is the service's
  private mrpSelect(page: SelectPageOptions) {
    return {
      ...page,
      search: undefined,
      value: { default: 'id', allowed: { id: inventoryItemMrps.id } },
      label: { default: 'amount', allowed: { amount: inventoryItemMrps.amount } },
      description: {
        default: 'printedStatus',
        allowed: {
          printedStatus: sql<string>`CASE WHEN ${inventoryItemMrps.isCurrent} THEN 'Currently printed' ELSE 'Older stock' END`,
        },
      },
      additionals: {
        allowed: {
          amount: sql<string>`${inventoryItemMrps.amount}`,
          currencyCode: inventoryItemMrps.currencyCode,
          isCurrent: inventoryItemMrps.isCurrent,
          uomId: inventoryItemMrps.uomId,
          uomSymbol: uom.symbol,
          amountLabel: computedAdditional<string>({ needs: ['amount', 'currencyCode', 'uomSymbol'] }),
        },
      },
      orderBy: {
        default: 'current',
        allowed: {
          current: [{ by: inventoryItemMrps.isCurrent, direction: 'desc' as const }, inventoryItemMrps.amount],
          amount: inventoryItemMrps.amount,
        },
      },
      joins: [{ table: uom, on: eq(uom.id, inventoryItemMrps.uomId), type: 'inner' as const }],
    };
  }
}
