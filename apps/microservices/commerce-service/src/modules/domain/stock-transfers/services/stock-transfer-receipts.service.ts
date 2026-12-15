import { Injectable, Logger } from '@nestjs/common';
import { type FieldMap, FilterProcessor } from '@vritti/api-sdk/conditions';
import type { TableState } from '@vritti/api-sdk/data-table';
import { desc, eq } from '@vritti/api-sdk/drizzle-orm';
import {
  type NewStockTransferReceipt,
  type NewStockTransferReceiptLine,
  type StockTransferReceipt,
  stockTransferReceipts,
} from '@/db/schema';
import { StockTransferReceiptRowDto } from '../dto/entity/stock-transfer-receipt-row.dto';
import { StockTransferReceiptLinesDomainRepository } from '../repositories/stock-transfer-receipt-lines.repository';
import { StockTransferReceiptsDomainRepository } from '../repositories/stock-transfer-receipts.repository';

@Injectable()
export class StockTransferReceiptsDomainService {
  private readonly logger = new Logger(StockTransferReceiptsDomainService.name);

  private static readonly SORT_FIELD_MAP: FieldMap = {
    receiptNumber: { column: stockTransferReceipts.receiptNumber, type: 'string' },
    receiptDate: { column: stockTransferReceipts.receiptDate, type: 'string' },
    createdAt: { column: stockTransferReceipts.createdAt, type: 'string' },
  };

  constructor(
    private readonly repository: StockTransferReceiptsDomainRepository,
    private readonly linesRepository: StockTransferReceiptLinesDomainRepository,
  ) {}

  // Writes a receipt's header under the next receipt number, in the caller's transaction
  async create(input: Omit<NewStockTransferReceipt, 'receiptNumber'>): Promise<StockTransferReceipt> {
    const receiptNumber = await this.repository.generateReceiptNumber();
    const receipt = await this.repository.create({ ...input, receiptNumber });
    this.logger.log(`Created stock transfer receipt ${receipt.receiptNumber}`);
    return receipt;
  }

  // Writes a receipt's lines, in the caller's transaction
  async addLines(lines: NewStockTransferReceiptLine[]): Promise<void> {
    await this.linesRepository.createMany(lines);
  }

  // Returns one page of a transfer's receipts, newest first
  async findForTable(
    transferId: string,
    state: TableState,
  ): Promise<{ result: StockTransferReceiptRowDto[]; count: number }> {
    const orderBy = FilterProcessor.buildOrderBy(state.sort, StockTransferReceiptsDomainService.SORT_FIELD_MAP);
    const { limit = 20, offset = 0 } = state.pagination;
    const { result, count } = await this.repository.findForTable({
      where: eq(stockTransferReceipts.stockTransferId, transferId),
      orderBy: orderBy.length > 0 ? orderBy : [desc(stockTransferReceipts.createdAt)],
      limit,
      offset,
    });
    return { result: result.map(StockTransferReceiptRowDto.from), count };
  }

  // Counts a transfer's receipts
  countOfTransfer(transferId: string): Promise<number> {
    return this.repository.count(eq(stockTransferReceipts.stockTransferId, transferId));
  }
}
