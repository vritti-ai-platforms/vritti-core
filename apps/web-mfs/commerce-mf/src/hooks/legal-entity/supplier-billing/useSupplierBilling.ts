import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { SupplierBillingDetail } from '@/schemas/supplier-billing';
import { getSupplierBilling } from '@/services/legal-entity/supplier-billing.service';
import { LE_SUPPLIER_BILLING_DOCUMENT_KEY } from './keys';

// Fetches an invoice with its lines and holds, for its page
export function useSupplierBilling(invoiceId: string) {
  return useSuspenseQuery<SupplierBillingDetail, AxiosError>({
    queryKey: LE_SUPPLIER_BILLING_DOCUMENT_KEY(invoiceId),
    queryFn: () => getSupplierBilling(invoiceId),
  });
}
