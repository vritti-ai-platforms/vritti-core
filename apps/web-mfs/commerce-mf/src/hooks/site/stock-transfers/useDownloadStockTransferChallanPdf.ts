import { type UseMutationOptions, useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { downloadStockTransferChallanPdf } from '@/services/site/stock-transfers.service';

// Downloads an issue's delivery challan on demand
export function useDownloadStockTransferChallanPdf(
  options?: Omit<UseMutationOptions<Blob, AxiosError, string>, 'mutationFn'>,
) {
  return useMutation<Blob, AxiosError, string>({
    ...options,
    mutationFn: downloadStockTransferChallanPdf,
  });
}
