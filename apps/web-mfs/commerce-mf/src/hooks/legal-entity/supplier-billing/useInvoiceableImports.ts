import { useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { InvoiceableImports, SupplierBillingRef } from '@/schemas/supplier-billing';
import { getInvoiceableImports } from '@/services/legal-entity/supplier-billing.service';
import { LE_INVOICEABLE_IMPORTS_KEY } from './keys';

// Fetches the import costs an invoice's supplier bills and the duty it paid for us, for the invoice's line picker
export function useInvoiceableImports(invoice: SupplierBillingRef) {
  return useQuery<InvoiceableImports, AxiosError>({
    queryKey: LE_INVOICEABLE_IMPORTS_KEY(invoice.id),
    queryFn: () => getInvoiceableImports(invoice.id),
  });
}
