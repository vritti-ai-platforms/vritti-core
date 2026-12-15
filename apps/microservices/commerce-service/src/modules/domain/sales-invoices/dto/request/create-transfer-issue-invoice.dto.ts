import type { CurrencyCode } from '@vritti/api-sdk/money';
import type { SalesInvoiceAddress } from '@/db/schema';

export interface TransferIssueInvoiceLineInput {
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
  currencyCode: CurrencyCode;
  lines: TransferIssueInvoiceLineInput[];
  sellerAddress?: SalesInvoiceAddress;
  buyerAddress?: SalesInvoiceAddress;
  createdBy?: string;
}

export interface CreatedTransferIssueInvoice {
  id: string;
  invoiceNumber: string;
  subtotal: bigint;
  taxAmount: bigint;
  totalAmount: bigint;
}
