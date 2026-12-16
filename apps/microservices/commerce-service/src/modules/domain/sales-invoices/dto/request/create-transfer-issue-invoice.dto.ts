import type { Address } from '@vritti/api-sdk/address';
import type { CurrencyCode } from '@vritti/api-sdk/money';

export interface TransferIssueInvoiceLineInput {
  stockTransferItemId: string;
  inventoryItemId: string;
  uomId: string;
  unitQty: string;
  stockQty: string;
  taxableValue: bigint;
}

export interface CreateTransferIssueInvoiceInput {
  siteId: string;
  legalEntityId: string;
  buyerSiteId: string;
  buyerLegalEntityId: string;
  sellerRegistrationId: string;
  buyerRegistrationId: string;
  sourceId: string;
  invoiceDate: string;
  // The month (1–12) the seller's legal entity starts its fiscal year in, which the invoice is numbered within
  fiscalYearStartMonth: number;
  currencyCode: CurrencyCode;
  lines: TransferIssueInvoiceLineInput[];
  // Owed by the buyer from another legal entity under this term by this date; none between sites of one legal entity
  payment: { paymentTermId: string; dueDate: string } | null;
  sellerAddress?: Address;
  buyerAddress?: Address;
  createdBy?: string;
}

export interface CreatedTransferIssueInvoiceLine {
  unitPrice: bigint;
  taxableValue: bigint;
  taxAmount: bigint;
}

export interface CreatedTransferIssueInvoice {
  id: string;
  invoiceNumber: string;
  subtotal: bigint;
  taxAmount: bigint;
  totalAmount: bigint;
  // Each line as invoiced, in the order given
  lines: CreatedTransferIssueInvoiceLine[];
}
