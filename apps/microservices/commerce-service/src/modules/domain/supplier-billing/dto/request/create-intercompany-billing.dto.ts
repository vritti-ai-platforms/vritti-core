import type { CurrencyCode } from '@vritti/api-sdk/money';

export interface IntercompanyBillingLineInput {
  purchaseOrderItemId: string;
  inventoryItemId: string;
  uomId: string;
  // What is invoiced, in the stock unit
  primaryQty: string;
  // What it counts for on its order line, in the stock unit: a piece counts as the order says whatever it weighs
  orderPrimaryQty: string;
  unitPrice: bigint;
  taxAmount: bigint;
  lineTotal: bigint;
}

// The tax invoice another of our companies' sites raised for what it shipped, as the receiving legal entity books it
export interface CreateIntercompanyBillingInput {
  siteId: string;
  legalEntityId: string;
  supplierId: string;
  customerBillingId: string;
  partyTaxRegistrationId: string;
  documentNumber: string;
  documentDate: string;
  currencyCode: CurrencyCode;
  // Owed under the term by the date to another of our companies; neither between sites of one company
  payment: { paymentTermId: string; dueDate: string } | null;
  subtotal: bigint;
  taxAmount: bigint;
  totalAmount: bigint;
  lines: IntercompanyBillingLineInput[];
  postedBy: string | null;
}

// The supplying company's credit note on its invoice, as the receiving legal entity books it against its own copy
export interface CreateIntercompanyCreditNoteInput {
  correctsBillingId: string;
  customerBillingId: string;
  documentNumber: string;
  documentDate: string;
  subtotal: bigint;
  taxAmount: bigint;
  totalAmount: bigint;
  lines: IntercompanyBillingLineInput[];
  postedBy: string;
}
