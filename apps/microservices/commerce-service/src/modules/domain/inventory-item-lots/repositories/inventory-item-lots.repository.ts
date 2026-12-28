import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type DisplayUnitRatios,
  displayUnitRatios,
  type InventoryItemLot,
  type InventoryItemLotUomSize,
  inventoryItemLots,
  inventoryItemLotUomSizes,
  inventoryItemQuants,
  inventoryItems,
  type NewInventoryItemLotUomSize,
  quantOnHand,
  uom,
} from '@/db/schema';

// What a batch was measured at: so many of the unit came to so many of the item's stock unit
export interface InventoryItemLotSize {
  uomSymbol: string;
  uomQty: number;
  primaryUomQty: number;
}

export type InventoryItemLotWithStock = InventoryItemLot & {
  stockedQuantity: string;
  reservedQuantity: string;
  packQty: number | null;
  // What the batch was measured at, none for an item whose sizes are all fixed
  size: InventoryItemLotSize | null;
  displayUnitRatios: DisplayUnitRatios;
};

@Injectable()
export class InventoryItemLotsDomainRepository extends PrimaryBaseRepository<typeof inventoryItemLots> {
  constructor(database: PrimaryDatabaseService) {
    super(database, inventoryItemLots);
  }

  // Returns one item's lots for its table, each with its stocked and reserved totals and its item's display-unit ratios
  async findLotsForTable(
    inventoryItemId: string,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number },
  ): Promise<{ result: InventoryItemLotWithStock[]; count: number }> {
    const baseWhere = eq(inventoryItemLots.inventoryItemId, inventoryItemId);
    const combinedWhere = options.where ? and(baseWhere, options.where) : baseWhere;
    const lotSize = this.db
      .select({
        size: sql`json_build_object('uomSymbol', ${uom.symbol}, 'uomQty', ${inventoryItemLotUomSizes.uomQty}, 'primaryUomQty', ${inventoryItemLotUomSizes.primaryUomQty})`,
      })
      .from(inventoryItemLotUomSizes)
      .innerJoin(uom, eq(uom.id, inventoryItemLotUomSizes.uomId))
      .where(eq(inventoryItemLotUomSizes.lotId, inventoryItemLots.id));
    return this.findAllAndCount<InventoryItemLotWithStock>({
      select: {
        id: inventoryItemLots.id,
        organizationId: inventoryItemLots.organizationId,
        inventoryItemId: inventoryItemLots.inventoryItemId,
        lotNumber: inventoryItemLots.lotNumber,
        manufacturingDate: inventoryItemLots.manufacturingDate,
        expiryDate: inventoryItemLots.expiryDate,
        mrp: inventoryItemLots.mrp,
        createdAt: inventoryItemLots.createdAt,
        updatedAt: inventoryItemLots.updatedAt,
        stockedQuantity: sql<string>`COALESCE(SUM(${inventoryItemQuants.quantity}), 0)`.as('stockedQuantity'),
        reservedQuantity: sql<string>`COALESCE(SUM(${inventoryItemQuants.reservedQuantity}), 0)`.as('reservedQuantity'),
        packQty: sql<number | null>`SUM(${inventoryItemQuants.packQty})`.mapWith(Number),
        size: sql<InventoryItemLotSize | null>`(${lotSize})`,
        displayUnitRatios: displayUnitRatios(),
      },
      joins: [
        { table: inventoryItems, on: eq(inventoryItems.id, inventoryItemLots.inventoryItemId), type: 'inner' },
        {
          table: inventoryItemQuants,
          on: and(eq(inventoryItemQuants.lotId, inventoryItemLots.id), quantOnHand) as SQL,
        },
      ],
      groupBy: [inventoryItemLots.id, inventoryItems.id],
      where: combinedWhere,
      orderBy: options.orderBy?.length ? options.orderBy : [asc(inventoryItemLots.expiryDate)],
      limit: options.limit,
      offset: options.offset,
    });
  }

  // Checks if a lot already exists for this item
  async findByItemAndNumber(inventoryItemId: string, lotNumber: string): Promise<InventoryItemLot | undefined> {
    const rows = await this.db
      .select()
      .from(inventoryItemLots)
      .where(and(eq(inventoryItemLots.inventoryItemId, inventoryItemId), eq(inventoryItemLots.lotNumber, lotNumber)))
      .limit(1);
    return rows[0] as InventoryItemLot | undefined;
  }

  async createLot(data: typeof inventoryItemLots.$inferInsert): Promise<InventoryItemLot> {
    const results = await this.db.insert(inventoryItemLots).values(data).returning();
    return results[0] as InventoryItemLot;
  }

  // Returns what a batch was measured at, if it was
  async findSize(lotId: string): Promise<InventoryItemLotUomSize | undefined> {
    const [size] = await this.db
      .select()
      .from(inventoryItemLotUomSizes)
      .where(eq(inventoryItemLotUomSizes.lotId, lotId))
      .limit(1);
    return size;
  }

  async createSize(size: NewInventoryItemLotUomSize): Promise<void> {
    await this.db.insert(inventoryItemLotUomSizes).values(size);
  }

  async updateMrp(id: string, mrp: bigint | null, mrpCurrencyCode: string | null): Promise<void> {
    await this.db.update(inventoryItemLots).set({ mrp, mrpCurrencyCode }).where(eq(inventoryItemLots.id, id));
  }
}
