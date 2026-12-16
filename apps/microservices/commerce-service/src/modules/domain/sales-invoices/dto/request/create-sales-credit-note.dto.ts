import type { SalesInvoiceSourceType } from '@/db/schema';

export interface SalesCreditNoteLineInput {
  correctsLineId: string;
  // What is taken back, in the line's stock unit
  stockQty: string;
  // Its value before tax, in minor units
  taxableValue: bigint;
}

// A credit note taking part of an invoice back, raised by the seller in the caller's transaction
export interface CreateSalesCreditNoteInput {
  correctsInvoiceId: string;
  sourceType: SalesInvoiceSourceType;
  sourceId: string;
  creditDate: string;
  // The month (1–12) the seller's legal entity starts its fiscal year in, which the credit note is numbered within
  fiscalYearStartMonth: number;
  lines: SalesCreditNoteLineInput[];
  createdBy: string;
}

export interface CreatedSalesCreditNoteLine {
  correctsLineId: string;
  stockTransferItemId: string | null;
  inventoryItemId: string;
  uomId: string;
  stockQty: string;
  unitPrice: bigint;
  taxableValue: bigint;
  taxAmount: bigint;
}

export interface CreatedSalesCreditNote {
  id: string;
  invoiceNumber: string;
  subtotal: bigint;
  taxAmount: bigint;
  totalAmount: bigint;
  // Each line as credited, in the order given
  lines: CreatedSalesCreditNoteLine[];
}
