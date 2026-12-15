import { type UseMutationOptions, useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { downloadSalesInvoicePdf } from '@/services/site/sales-invoices.service';

// Downloads an invoice's PDF on demand
export function useDownloadSalesInvoicePdf(options?: Omit<UseMutationOptions<Blob, AxiosError, string>, 'mutationFn'>) {
  return useMutation<Blob, AxiosError, string>({
    ...options,
    mutationFn: downloadSalesInvoicePdf,
  });
}
