import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { asc, eq, getColumns, sql } from '@vritti/api-sdk/drizzle-orm';
import { alias } from '@vritti/api-sdk/drizzle-pg-core';
import {
  goodsReceiptLines,
  type ImportLandedCost,
  importConsignmentLines,
  importLandedCosts,
  inventoryItemQuants,
  type NewImportLandedCost,
} from '@/db/schema';

const putIn = alias(goodsReceiptLines, 'put_in_lines');

// The stock a receipt item landed in, with what it put into it and how much of all that was ever put in is on hand
export type LandedQuant = { quantId: string; receivedQuantity: number; onHand: number; putIn: number };

@Injectable()
export class ImportLandedCostsDomainRepository extends PrimaryBaseRepository<typeof importLandedCosts> {
  constructor(database: PrimaryDatabaseService) {
    super(database, importLandedCosts);
  }

  // Records what stock took of a consignment's costs
  async createMany(rows: NewImportLandedCost[]): Promise<void> {
    if (rows.length === 0) return;
    await this.db.insert(importLandedCosts).values(rows);
  }

  // Returns what stock took of a consignment's costs, in the order it was received
  findByConsignment(consignmentId: string): Promise<ImportLandedCost[]> {
    return this.db
      .select(getColumns(importLandedCosts))
      .from(importLandedCosts)
      .innerJoin(importConsignmentLines, eq(importConsignmentLines.id, importLandedCosts.consignmentLineId))
      .where(eq(importConsignmentLines.consignmentId, consignmentId))
      .orderBy(asc(importLandedCosts.createdAt), asc(importLandedCosts.id));
  }

  // Returns the stock a goods receipt item landed in
  findReceiptItemQuants(goodsReceiptItemId: string): Promise<LandedQuant[]> {
    const inflow = this.db
      .select({ total: sql`coalesce(sum(${putIn.primaryUomQty}), 0)` })
      .from(putIn)
      .where(eq(putIn.resolvedQuantId, inventoryItemQuants.id));
    return this.db
      .select({
        quantId: inventoryItemQuants.id,
        receivedQuantity: sql<number>`sum(${goodsReceiptLines.primaryUomQty})`.mapWith(Number),
        onHand: inventoryItemQuants.quantity,
        putIn: sql<number>`(${inflow})`.mapWith(Number),
      })
      .from(goodsReceiptLines)
      .innerJoin(inventoryItemQuants, eq(inventoryItemQuants.id, goodsReceiptLines.resolvedQuantId))
      .where(eq(goodsReceiptLines.goodsReceiptItemId, goodsReceiptItemId))
      .groupBy(inventoryItemQuants.id, inventoryItemQuants.quantity);
  }

  // Forgets what stock took of a cost, once it took nothing
  async deleteByCost(consignmentCostId: string): Promise<void> {
    await this.deleteMany(eq(importLandedCosts.consignmentCostId, consignmentCostId));
  }
}
