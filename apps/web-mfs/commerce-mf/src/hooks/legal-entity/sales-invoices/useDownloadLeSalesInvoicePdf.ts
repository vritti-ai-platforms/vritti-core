import { type UseMutationOptions, useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { downloadLeSalesInvoicePdf } from '@/services/legal-entity/sales-invoices.service';

// Downloads an invoice's PDF on demand
export function useDownloadLeSalesInvoicePdf(
  options?: Omit<UseMutationOptions<Blob, AxiosError, string>, 'mutationFn'>,
) {
  return useMutation<Blob, AxiosError, string>({
    ...options,
    mutationFn: downloadLeSalesInvoicePdf,
  });
}
