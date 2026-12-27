import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, gt, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  inventoryItemQuants,
  inventoryItemSites,
  inventoryItemSiteValuationChanges,
  type NewValuationRun,
  type NewValuationRunItem,
  quantOnHand,
  ValuationChangeKindValues,
  type ValuationRun,
  valuationRunItems,
  valuationRuns,
} from '@/db/schema';

// An item's stock on hand at a site with how the site values it
export interface HeldStockRow {
  inventoryItemSiteId: string;
  onHand: string;
  stockValue: bigint;
  valuationPrice: bigint | null;
}

// One arrival of an item at a site that still counts toward its stock on hand — a receipt, or stock that came back or
// was found — latest first within the item
export interface ReceiptLayerRow {
  inventoryItemSiteId: string;
  quantity: number;
  value: bigint;
}

@Injectable()
export class ValuationRunsDomainRepository extends PrimaryBaseRepository<typeof valuationRuns> {
  constructor(database: PrimaryDatabaseService) {
    super(database, valuationRuns);
  }

  // Keeps a run with the items it valued
  async createRun(run: NewValuationRun, items: Omit<NewValuationRunItem, 'valuationRunId'>[]): Promise<ValuationRun> {
    const [created] = await this.db.insert(valuationRuns).values(run).returning();
    if (items.length > 0) {
      await this.db.insert(valuationRunItems).values(items.map((item) => ({ ...item, valuationRunId: created.id })));
    }
    return created;
  }

  findForTable(options: {
    where?: SQL;
    orderBy?: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: ValuationRun[]; count: number }> {
    return this.findAllAndCount<ValuationRun>(options);
  }

  // Every item a site holds stock of, with what its books hold that stock at
  findHeldStock(siteId: string): Promise<HeldStockRow[]> {
    return this.db
      .select({
        inventoryItemSiteId: inventoryItemSites.id,
        onHand: sql<string>`sum(${inventoryItemQuants.quantity})`,
        stockValue: inventoryItemSites.stockValue,
        valuationPrice: inventoryItemSites.valuationPrice,
      })
      .from(inventoryItemSites)
      .innerJoin(
        inventoryItemQuants,
        and(
          eq(inventoryItemQuants.inventoryItemId, inventoryItemSites.inventoryItemId),
          eq(inventoryItemQuants.siteId, inventoryItemSites.siteId),
          gt(inventoryItemQuants.quantity, 0),
          quantOnHand,
        ),
      )
      .where(eq(inventoryItemSites.siteId, siteId))
      .groupBy(inventoryItemSites.id);
  }

  // The arrivals that cover the stock each item at a site holds, latest first: receipts, and stock that came back from
  // a delivery or was found in a stock adjustment, at what each was worth. Reading back from the latest, every arrival
  // up to the one that completes the quantity on hand, so old ones of stock long gone are not read
  findCoveringReceipts(siteId: string): Promise<ReceiptLayerRow[]> {
    const held = this.db
      .select({
        inventoryItemSiteId: inventoryItemSites.id,
        onHand: sql<string>`sum(${inventoryItemQuants.quantity})`.as('on_hand'),
      })
      .from(inventoryItemSites)
      .innerJoin(
        inventoryItemQuants,
        and(
          eq(inventoryItemQuants.inventoryItemId, inventoryItemSites.inventoryItemId),
          eq(inventoryItemQuants.siteId, inventoryItemSites.siteId),
          gt(inventoryItemQuants.quantity, 0),
          quantOnHand,
        ),
      )
      .where(eq(inventoryItemSites.siteId, siteId))
      .groupBy(inventoryItemSites.id)
      .as('held');
    const receipts = this.db
      .select({
        id: inventoryItemSiteValuationChanges.id,
        inventoryItemSiteId: inventoryItemSiteValuationChanges.inventoryItemSiteId,
        quantity: inventoryItemSiteValuationChanges.quantity,
        value: inventoryItemSiteValuationChanges.value,
        createdAt: inventoryItemSiteValuationChanges.createdAt,
        receivedSince:
          sql<string>`sum(${inventoryItemSiteValuationChanges.quantity}) over (partition by ${inventoryItemSiteValuationChanges.inventoryItemSiteId} order by ${inventoryItemSiteValuationChanges.createdAt} desc, ${inventoryItemSiteValuationChanges.id} desc)`.as(
            'received_since',
          ),
      })
      .from(inventoryItemSiteValuationChanges)
      .where(
        and(
          eq(inventoryItemSiteValuationChanges.siteId, siteId),
          inArray(inventoryItemSiteValuationChanges.kind, [
            ValuationChangeKindValues.RECEIPT,
            ValuationChangeKindValues.MIGRATION,
            ValuationChangeKindValues.RETURN,
          ]),
          gt(inventoryItemSiteValuationChanges.quantity, 0),
        ),
      )
      .as('receipts');
    return this.db
      .select({
        inventoryItemSiteId: receipts.inventoryItemSiteId,
        quantity: sql<number>`${receipts.quantity}`.mapWith(Number),
        value: sql<bigint>`coalesce(${receipts.value}, 0)`.mapWith(BigInt),
      })
      .from(receipts)
      .innerJoin(held, eq(held.inventoryItemSiteId, receipts.inventoryItemSiteId))
      .where(sql`${receipts.receivedSince} - ${receipts.quantity} < ${held.onHand}`)
      .orderBy(sql`${receipts.createdAt} desc`, sql`${receipts.id} desc`);
  }
}
