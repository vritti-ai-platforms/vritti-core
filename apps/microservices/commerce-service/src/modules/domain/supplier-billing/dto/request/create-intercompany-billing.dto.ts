import type { CurrencyCode } from '@vritti/api-sdk/money';

export interface IntercompanyBillingLineInput {
  stockTransferItemId: string;
  inventoryItemId: string;
  uomId: string;
  primaryQty: string;
  unitPrice: bigint;
  taxAmount: bigint;
  lineTotal: bigint;
}

// The supplying company's tax invoice for a transfer issue, as the receiving legal entity books it
export interface CreateIntercompanyBillingInput {
  siteId: string;
  legalEntityId: string;
  supplierId: string;
  salesInvoiceId: string;
  partyTaxRegistrationId: string;
  documentNumber: string;
  documentDate: string;
  currencyCode: CurrencyCode;
  paymentTermId: string;
  dueDate: string;
  subtotal: bigint;
  taxAmount: bigint;
  totalAmount: bigint;
  lines: IntercompanyBillingLineInput[];
  postedBy: string;
}

// The supplying company's credit note on its invoice, as the receiving legal entity books it against its own copy
export interface CreateIntercompanyCreditNoteInput {
  correctsBillingId: string;
  salesInvoiceId: string;
  documentNumber: string;
  documentDate: string;
  subtotal: bigint;
  taxAmount: bigint;
  totalAmount: bigint;
  lines: IntercompanyBillingLineInput[];
  postedBy: string;
}
