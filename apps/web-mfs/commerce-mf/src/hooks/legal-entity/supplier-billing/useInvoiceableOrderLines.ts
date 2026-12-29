import { useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { InvoiceableOrderLine, SupplierBillingRef } from '@/schemas/supplier-billing';
import { getInvoiceableOrderLines } from '@/services/legal-entity/supplier-billing.service';
import { LE_INVOICEABLE_ORDER_LINES_KEY } from './keys';

// Fetches the order lines an invoice's supplier may bill before the goods come, for its line picker
export function useInvoiceableOrderLines(invoice: SupplierBillingRef) {
  return useQuery<InvoiceableOrderLine[], AxiosError>({
    queryKey: LE_INVOICEABLE_ORDER_LINES_KEY(invoice.supplierId, invoice.siteId),
    queryFn: () => getInvoiceableOrderLines(invoice.supplierId, invoice.siteId),
  });
}
