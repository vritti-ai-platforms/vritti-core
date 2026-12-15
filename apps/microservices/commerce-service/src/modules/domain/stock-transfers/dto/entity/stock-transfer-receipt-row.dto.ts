import type { StockTransferReceiptRow } from '../../repositories/stock-transfer-receipts.repository';

export class StockTransferReceiptRowDto {
  id: string;
  receiptNumber: string;
  receiptDate: string;
  lineCount: number;
  createdAt: Date;

  // Shapes one receipt — received or written-off stock — for its transfer's table
  static from(row: StockTransferReceiptRow): StockTransferReceiptRowDto {
    const dto = new StockTransferReceiptRowDto();
    dto.id = row.id;
    dto.receiptNumber = row.receiptNumber;
    dto.receiptDate = row.receiptDate;
    dto.lineCount = row.lineCount;
    dto.createdAt = row.createdAt;
    return dto;
  }
}
