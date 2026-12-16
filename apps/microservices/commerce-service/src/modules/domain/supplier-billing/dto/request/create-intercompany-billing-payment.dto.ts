import type { SettlementMethod } from '@/db/schema';

// The receiving legal entity's side of a settlement recorded against another legal entity's sales invoice
export interface CreateIntercompanyBillingPaymentInput {
  supplierBillingId: string;
  salesInvoicePaymentId: string;
  amount: bigint;
  paymentDate: string;
  method: SettlementMethod;
  reference: string | null;
  createdBy: string;
}
