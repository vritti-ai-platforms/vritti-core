import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import {
  type NewStockTransferReceiptLine,
  type StockTransferReceiptLine,
  stockTransferReceiptLines,
} from '@/db/schema';

@Injectable()
export class StockTransferReceiptLinesDomainRepository extends PrimaryBaseRepository<typeof stockTransferReceiptLines> {
  constructor(database: PrimaryDatabaseService) {
    super(database, stockTransferReceiptLines);
  }

  // Inserts a receipt's lines
  async createMany(lines: NewStockTransferReceiptLine[]): Promise<StockTransferReceiptLine[]> {
    if (lines.length === 0) return [];
    return this.db.insert(stockTransferReceiptLines).values(lines).returning();
  }
}
