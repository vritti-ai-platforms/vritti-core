import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, eq, inArray, isNotNull, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type InventoryItemSite,
  type InventoryTracking,
  inventoryItemQuants,
  inventoryItemSites,
  inventoryItemSiteValuationChanges,
  inventoryItems,
  type NewInventoryItemSiteValuationChange,
  type PriceControl,
  quantOnHand,
} from '@/db/schema';

@Injectable()
export class ItemValuationDomainRepository extends PrimaryBaseRepository<typeof inventoryItemSiteValuationChanges> {
  constructor(database: PrimaryDatabaseService) {
    super(database, inventoryItemSiteValuationChanges);
  }

  // What a site values a stock unit of each given item at; an item the site does not carry or has never valued is
  // left out
  findValuationPrices(
    siteId: string,
    inventoryItemIds: string[],
  ): Promise<{ inventoryItemId: string; price: bigint | null; valuedPerBatch: boolean }[]> {
    if (inventoryItemIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        inventoryItemId: inventoryItemSites.inventoryItemId,
        price: inventoryItemSites.valuationPrice,
        valuedPerBatch: inventoryItemSites.valuedPerBatch,
      })
      .from(inventoryItemSites)
      .where(
        and(
          eq(inventoryItemSites.siteId, siteId),
          inArray(inventoryItemSites.inventoryItemId, inventoryItemIds),
          isNotNull(inventoryItemSites.valuationPrice),
        ),
      );
  }

  // Loads how a site carries an item and holds the row until the transaction ends, so two movements of the item value
  // it one after the other
  async findSiteItemForUpdate(inventoryItemId: string, siteId: string): Promise<InventoryItemSite | undefined> {
    const [siteItem] = await this.db
      .select()
      .from(inventoryItemSites)
      .where(and(eq(inventoryItemSites.inventoryItemId, inventoryItemId), eq(inventoryItemSites.siteId, siteId)))
      .for('update');
    return siteItem;
  }

  // Loads how a site carries an item
  async findSiteItem(inventoryItemId: string, siteId: string): Promise<InventoryItemSite | undefined> {
    const [siteItem] = await this.db
      .select()
      .from(inventoryItemSites)
      .where(and(eq(inventoryItemSites.inventoryItemId, inventoryItemId), eq(inventoryItemSites.siteId, siteId)));
    return siteItem;
  }

  // Returns how much of an item a site holds, leaving out what is still on its way in
  async findOnHand(inventoryItemId: string, siteId: string): Promise<string> {
    const [row] = await this.db
      .select({ onHand: sql<string>`coalesce(sum(${inventoryItemQuants.quantity}), 0)` })
      .from(inventoryItemQuants)
      .where(
        and(
          eq(inventoryItemQuants.inventoryItemId, inventoryItemId),
          eq(inventoryItemQuants.siteId, siteId),
          quantOnHand,
        ),
      );
    return row.onHand;
  }

  // Writes an item's valuation at a site: its price and what its stock on hand is worth
  async setValuation(siteItemId: string, valuation: { valuationPrice: bigint; stockValue: bigint }): Promise<void> {
    await this.db.update(inventoryItemSites).set(valuation).where(eq(inventoryItemSites.id, siteItemId));
  }

  // Writes how an item is valued at a site along with its price and stock value
  async setValuationControl(
    siteItemId: string,
    valuation: { valuationPrice: bigint; stockValue: bigint; priceControl: PriceControl; valuedPerBatch: boolean },
  ): Promise<void> {
    await this.db.update(inventoryItemSites).set(valuation).where(eq(inventoryItemSites.id, siteItemId));
  }

  // Returns how an item is tracked
  async findItemTracking(inventoryItemId: string): Promise<InventoryTracking | undefined> {
    const [row] = await this.db
      .select({ tracking: inventoryItems.tracking })
      .from(inventoryItems)
      .where(eq(inventoryItems.id, inventoryItemId));
    return row?.tracking;
  }

  // Keeps the numbers behind one change of a valuation price
  async addChange(change: NewInventoryItemSiteValuationChange): Promise<void> {
    await this.db.insert(inventoryItemSiteValuationChanges).values(change);
  }
}
