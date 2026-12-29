import { useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { InvoiceableDeliveryCost } from '@/schemas/delivery-costs';
import type { SupplierBillingRef } from '@/schemas/supplier-billing';
import { getInvoiceableDeliveryCosts } from '@/services/legal-entity/supplier-billing.service';
import { LE_INVOICEABLE_DELIVERY_COSTS_KEY } from './keys';

// Fetches what goods receipts took of freight, insurance and customs that an invoice can settle, for its line picker
export function useInvoiceableDeliveryCosts(invoice: SupplierBillingRef) {
  return useQuery<InvoiceableDeliveryCost[], AxiosError>({
    queryKey: LE_INVOICEABLE_DELIVERY_COSTS_KEY(invoice.id),
    queryFn: () => getInvoiceableDeliveryCosts(invoice.id),
  });
}
