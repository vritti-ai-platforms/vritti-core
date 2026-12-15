import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { SalesInvoiceDetail } from '@/schemas/sales-invoices';
import { getSalesInvoice } from '@/services/site/sales-invoices.service';
import { SALES_INVOICE_KEY } from './keys';

// Fetches an invoice with its lines, taxes and source
export function useSalesInvoice(id: string) {
  return useSuspenseQuery<SalesInvoiceDetail, AxiosError>({
    queryKey: SALES_INVOICE_KEY(id),
    queryFn: () => getSalesInvoice(id),
  });
}
