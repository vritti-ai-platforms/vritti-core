import { Injectable } from '@nestjs/common';
import { PrimaryBaseRepository, PrimaryDatabaseService } from '@vritti/api-sdk/database';
import { eq, getColumns, type SQL } from '@vritti/api-sdk/drizzle-orm';
import {
  type StockTransferReceipt,
  stockTransferReceiptLines,
  stockTransferReceiptNumberSeq,
  stockTransferReceipts,
} from '@/db/schema';

export type StockTransferReceiptRow = StockTransferReceipt & { lineCount: number };

@Injectable()
export class StockTransferReceiptsDomainRepository extends PrimaryBaseRepository<typeof stockTransferReceipts> {
  constructor(database: PrimaryDatabaseService) {
    super(database, stockTransferReceipts, { sequence: stockTransferReceiptNumberSeq });
  }

  // Generates the next sequential receipt number for the current month
  async generateReceiptNumber(): Promise<string> {
    const now = new Date();
    const yearMonth = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const nextNumber = await this.nextSequenceValue();
    return `STR-${yearMonth}-${String(nextNumber).padStart(4, '0')}`;
  }

  // Returns one page of a transfer's receipts, with how many lines each has
  findForTable(options: {
    where: SQL;
    orderBy: SQL[];
    limit: number;
    offset: number;
  }): Promise<{ result: StockTransferReceiptRow[]; count: number }> {
    return this.findAllAndCount<StockTransferReceiptRow>({
      select: {
        ...getColumns(stockTransferReceipts),
        lineCount: this.db.$count(
          stockTransferReceiptLines,
          eq(stockTransferReceiptLines.receiptId, stockTransferReceipts.id),
        ),
      },
      ...options,
    });
  }
}
