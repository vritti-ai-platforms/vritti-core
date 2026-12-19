import type { SettlementMethod } from '@/db/schema';

// A payment received against an invoice another legal entity owes, in the invoice currency's minor units
export interface CreateCustomerBillingPaymentInput {
  customerBillingId: string;
  amount: bigint;
  paymentDate: string;
  method: SettlementMethod;
  reference: string | null;
  createdBy: string;
}
