import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { and, asc, eq, getColumns, inArray, type SQL, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  type InventoryTracking,
  inventoryItems,
  itemIssuedStockQty,
  itemSettledStockQty,
  type NewStockTransferItem,
  type StockTransfer,
  type StockTransferItem,
  StockTransferReceiptLineTypeValues,
  stockTransferItems,
  stockTransfers,
  uom,
} from '@/db/schema';

export type StockTransferItemRow = StockTransferItem & {
  itemName: string;
  itemSku: string;
  tracking: InventoryTracking;
  uomSymbol: string;
  stockUomId: string;
  stockUomSymbol: string;
  stockUomAllowDecimal: boolean;
  issuedQty: number;
  receivedQty: number;
  writtenOffQty: number;
};

export type AllocatedTransferLine = Pick<
  StockTransferItem,
  'id' | 'stockTransferId' | 'stockQty' | 'cancelledStockQty'
> &
  Pick<StockTransfer, 'transferNumber' | 'status'> & {
    purchaseItemAllocationId: string;
    issuedQty: number;
  };

export type TransferItemUnitFacts = {
  tracking: InventoryTracking;
  stockUomId: string;
  stockUomAllowDecimal: boolean;
  unitAllowDecimal: boolean;
};

const stockUom = alias(uom, 'stock_uom');

@Injectable()
export class StockTransferItemsDomainRepository extends PrimaryBaseRepository<typeof stockTransferItems> {
  constructor(database: PrimaryDatabaseService) {
    super(database, stockTransferItems);
  }

  // Inserts many items in one statement
  async createMany(rows: NewStockTransferItem[]): Promise<StockTransferItem[]> {
    if (rows.length === 0) return [];
    return this.db.insert(stockTransferItems).values(rows).returning();
  }

  // Loads one item of the transfer with its names, units and how far it has got
  async findItem(transferId: string, itemId: string): Promise<StockTransferItemRow | undefined> {
    const [row] = await this.itemRows(
      and(eq(stockTransferItems.stockTransferId, transferId), eq(stockTransferItems.id, itemId)) as SQL,
    );
    return row;
  }

  // Loads every item of the transfer, in the order they were added
  findAllOfTransfer(transferId: string): Promise<StockTransferItemRow[]> {
    return this.itemRows(eq(stockTransferItems.stockTransferId, transferId));
  }

  // Loads the transfer lines raised for the given purchase allocations, with their transfer's number and status and what
  // of each is issued
  findAllocatedLines(allocationIds: string[]): Promise<AllocatedTransferLine[]> {
    if (allocationIds.length === 0) return Promise.resolve([]);
    return this.db
      .select({
        id: stockTransferItems.id,
        stockTransferId: stockTransferItems.stockTransferId,
        purchaseItemAllocationId: sql<string>`${stockTransferItems.purchaseItemAllocationId}`,
        stockQty: stockTransferItems.stockQty,
        cancelledStockQty: stockTransferItems.cancelledStockQty,
        transferNumber: stockTransfers.transferNumber,
        status: stockTransfers.status,
        issuedQty: itemIssuedStockQty(stockTransferItems.id),
      })
      .from(stockTransferItems)
      .innerJoin(stockTransfers, eq(stockTransfers.id, stockTransferItems.stockTransferId))
      .where(inArray(stockTransferItems.purchaseItemAllocationId, allocationIds))
      .orderBy(asc(stockTransferItems.createdAt), asc(stockTransferItems.id));
  }

  // Returns one page of the transfer's items with how far each has got
  findForTable(options: {
    where: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: StockTransferItemRow[]; count: number }> {
    return this.findAllAndCount<StockTransferItemRow>({ select: this.selection(), joins: this.joins(), ...options });
  }

  // Returns what checking a unit of an item needs: its tracking, its stock unit and whether each unit takes decimals
  async findUnitFacts(inventoryItemId: string, uomId: string): Promise<TransferItemUnitFacts | undefined> {
    const [row] = await this.db
      .select({
        tracking: inventoryItems.tracking,
        stockUomId: inventoryItems.uomId,
        stockUomAllowDecimal: stockUom.allowDecimal,
        unitAllowDecimal: uom.allowDecimal,
      })
      .from(inventoryItems)
      .innerJoin(stockUom, eq(stockUom.id, inventoryItems.uomId))
      .innerJoin(uom, eq(uom.id, uomId))
      .where(eq(inventoryItems.id, inventoryItemId))
      .limit(1);
    return row;
  }

  // Reads the items matching the condition, in the order they were added
  private itemRows(where: SQL): Promise<StockTransferItemRow[]> {
    return this.db
      .select(this.selection())
      .from(stockTransferItems)
      .innerJoin(inventoryItems, eq(inventoryItems.id, stockTransferItems.inventoryItemId))
      .innerJoin(uom, eq(uom.id, stockTransferItems.uomId))
      .innerJoin(stockUom, eq(stockUom.id, inventoryItems.uomId))
      .where(where)
      .orderBy(asc(stockTransferItems.createdAt), asc(stockTransferItems.id));
  }

  // What every read of an item selects
  private selection() {
    return {
      ...getColumns(stockTransferItems),
      itemName: inventoryItems.name,
      itemSku: inventoryItems.sku,
      tracking: inventoryItems.tracking,
      uomSymbol: uom.symbol,
      stockUomId: inventoryItems.uomId,
      stockUomSymbol: stockUom.symbol,
      stockUomAllowDecimal: stockUom.allowDecimal,
      issuedQty: itemIssuedStockQty(stockTransferItems.id),
      receivedQty: itemSettledStockQty(stockTransferItems.id, StockTransferReceiptLineTypeValues.RECEIVED),
      writtenOffQty: itemSettledStockQty(stockTransferItems.id, StockTransferReceiptLineTypeValues.WRITTEN_OFF),
    };
  }

  // The joins every read of an item needs
  private joins() {
    return [
      {
        table: inventoryItems,
        on: eq(inventoryItems.id, stockTransferItems.inventoryItemId),
        type: 'inner' as const,
      },
      { table: uom, on: eq(uom.id, stockTransferItems.uomId), type: 'inner' as const },
      { table: stockUom, on: eq(stockUom.id, inventoryItems.uomId), type: 'inner' as const },
    ];
  }
}
