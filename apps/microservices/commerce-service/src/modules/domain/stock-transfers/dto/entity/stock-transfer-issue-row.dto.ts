import { CurrencyAmountDto } from '@vritti/api-sdk/money';
import type { StockTransferDocumentType } from '@/db/schema';
import type { StockTransferIssueRow } from '../../repositories/stock-transfer-issues.repository';

export type StockTransferSalesInvoiceRef = { id: string; invoiceNumber: string };

// An issue taken back before anything of it arrived: when, and why
export type StockTransferIssueReversal = { reversedAt: string; reason: string };

export class StockTransferIssueRowDto {
  id: string;
  issueNumber: string;
  issueDate: string;
  documentType: StockTransferDocumentType;
  valueAtCost: CurrencyAmountDto;
  transportDocumentNumber: string | null;
  salesInvoice: StockTransferSalesInvoiceRef | null;
  reversal: StockTransferIssueReversal | null;
  lineCount: number;
  createdAt: Date;

  // Shapes one issue for its transfer's table
  static from(row: StockTransferIssueRow): StockTransferIssueRowDto {
    const dto = new StockTransferIssueRowDto();
    dto.id = row.id;
    dto.issueNumber = row.issueNumber;
    dto.issueDate = row.issueDate;
    dto.documentType = row.documentType;
    dto.valueAtCost = CurrencyAmountDto.from(row.value, row.currencyCode);
    dto.transportDocumentNumber = row.transportDocumentNumber;
    dto.salesInvoice = salesInvoiceOf(row);
    dto.reversal = reversalOf(row);
    dto.lineCount = row.lineCount;
    dto.createdAt = row.createdAt;
    return dto;
  }
}

// The tax invoice raised for an issue, or none for a delivery note
export function salesInvoiceOf(
  row: Pick<StockTransferIssueRow, 'salesInvoiceId' | 'salesInvoiceNumber'>,
): StockTransferSalesInvoiceRef | null {
  return row.salesInvoiceId && row.salesInvoiceNumber
    ? { id: row.salesInvoiceId, invoiceNumber: row.salesInvoiceNumber }
    : null;
}

// When and why an issue was taken back, or none while it stands
export function reversalOf(
  row: Pick<StockTransferIssueRow, 'reversedAt' | 'reversalReason'>,
): StockTransferIssueReversal | null {
  return row.reversedAt && row.reversalReason
    ? { reversedAt: row.reversedAt.toISOString(), reason: row.reversalReason }
    : null;
}
