import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { aliasedTable, and, desc, eq, ne, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import {
  type DisplayUnitRatios,
  displayUnitRatios,
  type InventoryTracking,
  InventoryTrackingValues,
  inventoryItemLots,
  inventoryItemQuants,
  inventoryItems,
  locations,
  type StockAdjustmentLine,
  stockAdjustmentLineItems,
  stockAdjustmentLines,
  stockAdjustmentLots,
  stockAdjustments,
  uom,
} from '@/db/schema';

const quantLocations = aliasedTable(locations, 'quant_locations');
export { quantLocations };

export type StockAdjustmentLineWithRefs = StockAdjustmentLine & {
  locationName: string | null;
  locationPath: string | null;
  uomName: string;
  uomSymbol: string;
  quantLotNumber: string | null;
  quantLocationId: string | null;
  quantLocationName: string | null;
  quantLocationPath: string | null;
  quantTotalQuantity: string | null;
  quantReservedQuantity: string | null;
  quantPackQty: number | null;
  lotNumber: string | null;
  lotManufacturingDate: string | null;
  lotExpiryDate: string | null;
  lineItemsCount: number;
  displayUnitRatios: DisplayUnitRatios;
};

@Injectable()
export class StockAdjustmentLinesDomainRepository extends PrimaryBaseRepository<typeof stockAdjustmentLines> {
  constructor(database: PrimaryDatabaseService) {
    super(database, stockAdjustmentLines);
  }

  async findByAdjustmentId(adjustmentId: string): Promise<StockAdjustmentLineWithRefs[]> {
    return this.runRichSelect(eq(stockAdjustmentLines.stockAdjustmentId, adjustmentId));
  }

  async findForTable(
    adjustmentId: string,
    options: { where?: SQL; orderBy?: SQL[]; limit: number; offset: number; lotId?: string | null },
  ): Promise<{ result: StockAdjustmentLineWithRefs[]; count: number }> {
    const scopeWhere = options.lotId
      ? and(
          eq(stockAdjustmentLines.stockAdjustmentId, adjustmentId),
          eq(stockAdjustmentLines.stockAdjustmentLotId, options.lotId),
        )
      : eq(stockAdjustmentLines.stockAdjustmentId, adjustmentId);
    const combinedWhere = options.where ? and(scopeWhere, options.where) : scopeWhere;
    const lineItemsCountSql = sql<number>`(
      SELECT COUNT(*) FROM ${stockAdjustmentLineItems}
      WHERE ${stockAdjustmentLineItems.stockAdjustmentLineId} = ${stockAdjustmentLines.id}
    )`.mapWith(Number);
    const { result, count } = await this.findAllAndCount<StockAdjustmentLineWithRefs>({
      select: {
        id: stockAdjustmentLines.id,
        organizationId: stockAdjustmentLines.organizationId,
        siteId: stockAdjustmentLines.siteId,
        stockAdjustmentId: stockAdjustmentLines.stockAdjustmentId,
        stockAdjustmentLotId: stockAdjustmentLines.stockAdjustmentLotId,
        locationId: stockAdjustmentLines.locationId,
        quantId: stockAdjustmentLines.quantId,
        uomId: stockAdjustmentLines.uomId,
        uomName: uom.name,
        uomSymbol: uom.symbol,
        primaryUomQty: stockAdjustmentLines.primaryUomQty,
        uomQty: stockAdjustmentLines.uomQty,
        packQty: stockAdjustmentLines.packQty,
        resolvedQuantId: stockAdjustmentLines.resolvedQuantId,
        isBalanced: stockAdjustmentLines.isBalanced,
        createdAt: stockAdjustmentLines.createdAt,
        updatedAt: stockAdjustmentLines.updatedAt,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
        lotNumber: stockAdjustmentLots.lotNumber,
        lotManufacturingDate: stockAdjustmentLots.manufacturingDate,
        lotExpiryDate: stockAdjustmentLots.expiryDate,
        quantLotNumber: inventoryItemLots.lotNumber,
        quantLocationId: inventoryItemQuants.locationId,
        quantLocationName: quantLocations.name,
        quantLocationPath: quantLocations.pathBreadcrumb,
        quantTotalQuantity: inventoryItemQuants.quantity,
        quantPackQty: inventoryItemQuants.packQty,
        quantReservedQuantity: inventoryItemQuants.reservedQuantity,
        lineItemsCount: lineItemsCountSql,
        displayUnitRatios: displayUnitRatios(),
      },
      joins: [
        { table: uom, on: eq(stockAdjustmentLines.uomId, uom.id), type: 'inner' },
        { table: stockAdjustments, on: eq(stockAdjustments.id, stockAdjustmentLines.stockAdjustmentId), type: 'inner' },
        { table: inventoryItems, on: eq(inventoryItems.id, stockAdjustments.inventoryItemId), type: 'inner' },
        { table: stockAdjustmentLots, on: eq(stockAdjustmentLines.stockAdjustmentLotId, stockAdjustmentLots.id) },
        { table: locations, on: eq(stockAdjustmentLines.locationId, locations.id) },
        { table: inventoryItemQuants, on: eq(stockAdjustmentLines.quantId, inventoryItemQuants.id) },
        { table: inventoryItemLots, on: eq(inventoryItemQuants.lotId, inventoryItemLots.id) },
        { table: quantLocations, on: eq(inventoryItemQuants.locationId, quantLocations.id) },
      ],
      where: combinedWhere,
      orderBy: options.orderBy?.length ? options.orderBy : [desc(stockAdjustmentLines.createdAt)],
      limit: options.limit,
      offset: options.offset,
    });
    return { result, count };
  }

  async findByAdjustmentIdAndLineId(
    adjustmentId: string,
    lineId: string,
  ): Promise<StockAdjustmentLineWithRefs | undefined> {
    const result = await this.runRichSelect(
      and(eq(stockAdjustmentLines.stockAdjustmentId, adjustmentId), eq(stockAdjustmentLines.id, lineId)),
    );
    return result[0];
  }

  async deleteLine(lineId: string): Promise<void> {
    await this.db.delete(stockAdjustmentLines).where(eq(stockAdjustmentLines.id, lineId));
  }

  async findOneByLotLocationUom(params: {
    adjustmentId: string;
    stockAdjustmentLotId: string | null;
    locationId: string;
    uomId: string;
  }): Promise<{ id: string } | undefined> {
    return this.query.findFirst({
      where: {
        stockAdjustmentId: params.adjustmentId,
        stockAdjustmentLotId: params.stockAdjustmentLotId ?? { isNull: true },
        locationId: params.locationId,
        uomId: params.uomId,
      },
    });
  }

  async findByAdjustmentIdAndQuantId(adjustmentId: string, quantId: string): Promise<{ id: string } | undefined> {
    return this.query.findFirst({ where: { stockAdjustmentId: adjustmentId, quantId } });
  }

  // Returns what a draft lot of the adjustment was measured at with what its lines hold, leaving out one line when given
  async findLotSize(adjustmentId: string, lotId: string, excludeLineId?: string) {
    const [lot] = await this.db
      .select({
        uomId: stockAdjustmentLots.uomId,
        uomQty: stockAdjustmentLots.uomQty,
        primaryUomQty: stockAdjustmentLots.primaryUomQty,
        placedQuantity: sql<string>`coalesce(sum(${stockAdjustmentLines.primaryUomQty}), 0)`,
        placedPieces: sql<string>`coalesce(sum(${stockAdjustmentLines.packQty}), 0)`,
      })
      .from(stockAdjustmentLots)
      .leftJoin(
        stockAdjustmentLines,
        and(
          eq(stockAdjustmentLines.stockAdjustmentLotId, stockAdjustmentLots.id),
          excludeLineId ? ne(stockAdjustmentLines.id, excludeLineId) : undefined,
        ),
      )
      .where(and(eq(stockAdjustmentLots.id, lotId), eq(stockAdjustmentLots.stockAdjustmentId, adjustmentId)))
      .groupBy(stockAdjustmentLots.id);
    return lot;
  }

  async setResolvedQuant(lineId: string, resolvedQuantId: string): Promise<void> {
    await this.db.update(stockAdjustmentLines).set({ resolvedQuantId }).where(eq(stockAdjustmentLines.id, lineId));
  }

  // Snapshots the write-off (sourceQuant.unit_cost × primary_uom_qty) onto a deduct-type SA line at publish time.
  async setWriteOff(lineId: string, amount: bigint, currency: string): Promise<void> {
    await this.db
      .update(stockAdjustmentLines)
      .set({ writeOffAmount: amount, writeOffCurrency: currency })
      .where(eq(stockAdjustmentLines.id, lineId));
  }

  async countByAdjustmentId(adjustmentId: string): Promise<number> {
    const [result] = await this.db
      .select({ count: sql<number>`COUNT(*)` })
      .from(stockAdjustmentLines)
      .where(eq(stockAdjustmentLines.stockAdjustmentId, adjustmentId));
    return Number(result?.count ?? 0);
  }

  async refreshIsBalanced(lineId: string, tracking: InventoryTracking): Promise<void> {
    if (tracking !== InventoryTrackingValues.SERIAL && tracking !== InventoryTrackingValues.LOT_SERIAL) return;
    await this.db
      .update(stockAdjustmentLines)
      .set({
        isBalanced: sql`(
          SELECT COUNT(*) FROM ${stockAdjustmentLineItems}
          WHERE ${stockAdjustmentLineItems.stockAdjustmentLineId} = ${stockAdjustmentLines}.id
        ) = ${stockAdjustmentLines.uomQty}`,
      })
      .where(eq(stockAdjustmentLines.id, lineId));
  }

  // Returns lines with mismatch (line_items count != uomQty) — for tracking='SERIAL' validation at publish
  async findUnbalancedItemLines(
    adjustmentId: string,
  ): Promise<{ lineId: string; lineUomQty: number; lineItemsCount: number; delta: number }[]> {
    const rows = await this.db
      .select({
        lineId: stockAdjustmentLines.id,
        lineUomQty: stockAdjustmentLines.uomQty,
        lineItemsCount: sql<number>`COUNT(${stockAdjustmentLineItems.id})`,
      })
      .from(stockAdjustmentLines)
      .leftJoin(stockAdjustmentLineItems, eq(stockAdjustmentLineItems.stockAdjustmentLineId, stockAdjustmentLines.id))
      .where(eq(stockAdjustmentLines.stockAdjustmentId, adjustmentId))
      .groupBy(stockAdjustmentLines.id, stockAdjustmentLines.uomQty);

    return rows
      .map((row) => {
        const lineUomQty = Number(row.lineUomQty);
        const lineItemsCount = Number(row.lineItemsCount ?? 0);
        return { lineId: row.lineId, lineUomQty, lineItemsCount, delta: lineUomQty - lineItemsCount };
      })
      .filter((row) => row.delta !== 0);
  }

  private async runRichSelect(
    where: SQL | undefined,
    orderBy?: SQL[],
    limit?: number,
    offset?: number,
  ): Promise<StockAdjustmentLineWithRefs[]> {
    const lineItemsCountSql = sql<number>`(
      SELECT COUNT(*) FROM ${stockAdjustmentLineItems}
      WHERE ${stockAdjustmentLineItems.stockAdjustmentLineId} = ${stockAdjustmentLines.id}
    )`.mapWith(Number);
    const query = this.db
      .select({
        id: stockAdjustmentLines.id,
        organizationId: stockAdjustmentLines.organizationId,
        siteId: stockAdjustmentLines.siteId,
        stockAdjustmentId: stockAdjustmentLines.stockAdjustmentId,
        stockAdjustmentLotId: stockAdjustmentLines.stockAdjustmentLotId,
        locationId: stockAdjustmentLines.locationId,
        quantId: stockAdjustmentLines.quantId,
        uomId: stockAdjustmentLines.uomId,
        uomName: uom.name,
        uomSymbol: uom.symbol,
        primaryUomQty: stockAdjustmentLines.primaryUomQty,
        uomQty: stockAdjustmentLines.uomQty,
        packQty: stockAdjustmentLines.packQty,
        resolvedQuantId: stockAdjustmentLines.resolvedQuantId,
        isBalanced: stockAdjustmentLines.isBalanced,
        createdAt: stockAdjustmentLines.createdAt,
        updatedAt: stockAdjustmentLines.updatedAt,
        locationName: locations.name,
        locationPath: locations.pathBreadcrumb,
        // Lot info (for OPENING register lines):
        lotNumber: stockAdjustmentLots.lotNumber,
        lotManufacturingDate: stockAdjustmentLots.manufacturingDate,
        lotExpiryDate: stockAdjustmentLots.expiryDate,
        // Source quant info (for deduct lines):
        quantLotNumber: inventoryItemLots.lotNumber,
        quantLocationId: inventoryItemQuants.locationId,
        quantLocationName: quantLocations.name,
        quantLocationPath: quantLocations.pathBreadcrumb,
        quantTotalQuantity: inventoryItemQuants.quantity,
        quantPackQty: inventoryItemQuants.packQty,
        quantReservedQuantity: inventoryItemQuants.reservedQuantity,
        lineItemsCount: lineItemsCountSql,
        displayUnitRatios: displayUnitRatios(),
      })
      .from(stockAdjustmentLines)
      .innerJoin(uom, eq(stockAdjustmentLines.uomId, uom.id))
      .innerJoin(stockAdjustments, eq(stockAdjustments.id, stockAdjustmentLines.stockAdjustmentId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, stockAdjustments.inventoryItemId))
      .leftJoin(stockAdjustmentLots, eq(stockAdjustmentLines.stockAdjustmentLotId, stockAdjustmentLots.id))
      .leftJoin(locations, eq(stockAdjustmentLines.locationId, locations.id))
      .leftJoin(inventoryItemQuants, eq(stockAdjustmentLines.quantId, inventoryItemQuants.id))
      .leftJoin(inventoryItemLots, eq(inventoryItemQuants.lotId, inventoryItemLots.id))
      .leftJoin(quantLocations, eq(inventoryItemQuants.locationId, quantLocations.id))
      .where(where ?? sql`TRUE`)
      .orderBy(...(orderBy?.length ? orderBy : [desc(stockAdjustmentLines.createdAt)]));

    const finalQuery = limit !== undefined ? query.limit(limit).offset(offset ?? 0) : query;
    const rows = await finalQuery;

    return rows as StockAdjustmentLineWithRefs[];
  }
}
