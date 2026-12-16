import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { asc, eq, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type InventoryTracking,
  inventoryItemLots,
  inventoryItems,
  issueLineSettledStockQty,
  locations,
  type NewStockTransferIssueLine,
  type StockTransferIssueLine,
  stockTransferIssueLines,
  stockTransferIssues,
  stockTransferItems,
  uom,
} from '@/db/schema';

export type StockTransferIssueLineRow = StockTransferIssueLine & {
  issueNumber: string;
  inventoryItemId: string;
  itemName: string;
  itemSku: string;
  commodityCode: string | null;
  tracking: InventoryTracking;
  stockUomSymbol: string;
  stockUomAllowDecimal: boolean;
  // Null where the reader is the receiving site, which doesn't see the supplying site's locations
  locationName: string | null;
  lotNumber: string | null;
  expiryDate: string | null;
  settledQty: number;
};

const stockUom = alias(uom, 'stock_uom');

@Injectable()
export class StockTransferIssueLinesDomainRepository extends PrimaryBaseRepository<typeof stockTransferIssueLines> {
  constructor(database: PrimaryDatabaseService) {
    super(database, stockTransferIssueLines);
  }

  // Inserts an issue's lines
  async createMany(lines: NewStockTransferIssueLine[]): Promise<StockTransferIssueLine[]> {
    if (lines.length === 0) return [];
    return this.db.insert(stockTransferIssueLines).values(lines).returning();
  }

  // Loads an issue's lines with their item, lot and source location
  findOfIssue(issueId: string): Promise<StockTransferIssueLineRow[]> {
    return this.lineRows(eq(stockTransferIssueLines.issueId, issueId));
  }

  // Loads every issue line of the transfer that still has stock on its way: issued, not taken back, and not all of it
  // received or written off
  findInTransit(transferId: string): Promise<StockTransferIssueLineRow[]> {
    return this.lineRows(
      sql`${stockTransferIssues.stockTransferId} = ${transferId} and ${stockTransferIssues.reversedAt} is null and ${stockTransferIssueLines.stockQty} > ${issueLineSettledStockQty(stockTransferIssueLines.id)}`,
    );
  }

  // Reads the lines matching the condition, issue by issue in the order they were posted
  private lineRows(where: SQL): Promise<StockTransferIssueLineRow[]> {
    return this.db
      .select({
        id: stockTransferIssueLines.id,
        organizationId: stockTransferIssueLines.organizationId,
        issueId: stockTransferIssueLines.issueId,
        stockTransferItemId: stockTransferIssueLines.stockTransferItemId,
        sourceQuantId: stockTransferIssueLines.sourceQuantId,
        locationId: stockTransferIssueLines.locationId,
        lotId: stockTransferIssueLines.lotId,
        supplierId: stockTransferIssueLines.supplierId,
        stockQty: stockTransferIssueLines.stockQty,
        unitCost: stockTransferIssueLines.unitCost,
        unitPrice: stockTransferIssueLines.unitPrice,
        transitQuantId: stockTransferIssueLines.transitQuantId,
        createdAt: stockTransferIssueLines.createdAt,
        issueNumber: stockTransferIssues.issueNumber,
        inventoryItemId: stockTransferItems.inventoryItemId,
        itemName: inventoryItems.name,
        itemSku: inventoryItems.sku,
        commodityCode: inventoryItems.commodityCode,
        tracking: inventoryItems.tracking,
        stockUomSymbol: stockUom.symbol,
        stockUomAllowDecimal: stockUom.allowDecimal,
        locationName: locations.name,
        lotNumber: inventoryItemLots.lotNumber,
        expiryDate: inventoryItemLots.expiryDate,
        settledQty: issueLineSettledStockQty(stockTransferIssueLines.id),
      })
      .from(stockTransferIssueLines)
      .innerJoin(stockTransferIssues, eq(stockTransferIssues.id, stockTransferIssueLines.issueId))
      .innerJoin(stockTransferItems, eq(stockTransferItems.id, stockTransferIssueLines.stockTransferItemId))
      .innerJoin(inventoryItems, eq(inventoryItems.id, stockTransferItems.inventoryItemId))
      .innerJoin(stockUom, eq(stockUom.id, inventoryItems.uomId))
      .leftJoin(locations, eq(locations.id, stockTransferIssueLines.locationId))
      .leftJoin(inventoryItemLots, eq(inventoryItemLots.id, stockTransferIssueLines.lotId))
      .where(where)
      .orderBy(
        asc(stockTransferIssues.postedAt),
        asc(stockTransferIssueLines.createdAt),
        asc(stockTransferIssueLines.id),
      );
  }
}
