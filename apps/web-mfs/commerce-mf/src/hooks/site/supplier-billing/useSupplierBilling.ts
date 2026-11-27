import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { SupplierBillingDetail } from '@/schemas/supplier-billing';
import { getSupplierBilling } from '@/services/site/supplier-billing.service';
import { SITE_SUPPLIER_BILLING_DOCUMENT_KEY } from './keys';

// Fetches one of the supplier's invoices at the session site, for its page
export function useSupplierBilling(supplierId: string, invoiceId: string) {
  return useSuspenseQuery<SupplierBillingDetail, AxiosError>({
    queryKey: SITE_SUPPLIER_BILLING_DOCUMENT_KEY(supplierId, invoiceId),
    queryFn: () => getSupplierBilling(supplierId, invoiceId),
  });
}
