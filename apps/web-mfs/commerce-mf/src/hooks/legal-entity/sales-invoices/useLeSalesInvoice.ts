import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { LeSalesInvoiceDetail } from '@/schemas/sales-invoices';
import { getLeSalesInvoice } from '@/services/legal-entity/sales-invoices.service';
import { LE_SALES_INVOICE_KEY } from './keys';

// Fetches an invoice with its lines, taxes, credit notes and settlements
export function useLeSalesInvoice(id: string) {
  return useSuspenseQuery<LeSalesInvoiceDetail, AxiosError>({
    queryKey: LE_SALES_INVOICE_KEY(id),
    queryFn: () => getLeSalesInvoice(id),
  });
}
