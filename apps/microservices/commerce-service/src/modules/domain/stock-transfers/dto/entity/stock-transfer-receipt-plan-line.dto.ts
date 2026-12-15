import Decimal from '@vritti/api-sdk/decimal';
import type { StockTransferIssueLineRow } from '../../repositories/stock-transfer-issue-lines.repository';
import { StockTransferPlanItemDto } from './stock-transfer-plan-item.dto';

export class StockTransferReceiptPlanLineDto {
  issueLineId: string;
  issueNumber: string;
  item: StockTransferPlanItemDto;
  lotNumber: string | null;
  expiryDate: string | null;
  // What of the line is still on its way: issued, less what is received or written off
  inTransitStockQty: number;

  // Shapes one issue line still on its way
  static from(row: StockTransferIssueLineRow): StockTransferReceiptPlanLineDto {
    const dto = new StockTransferReceiptPlanLineDto();
    dto.issueLineId = row.id;
    dto.issueNumber = row.issueNumber;
    dto.item = StockTransferPlanItemDto.from(row);
    dto.lotNumber = row.lotNumber;
    dto.expiryDate = row.expiryDate;
    dto.inTransitStockQty = inTransitOfLine(row).toNumber();
    return dto;
  }
}

// What of an issue line is still on its way
export function inTransitOfLine(row: Pick<StockTransferIssueLineRow, 'stockQty' | 'settledQty'>): Decimal {
  return new Decimal(row.stockQty).minus(row.settledQty);
}
