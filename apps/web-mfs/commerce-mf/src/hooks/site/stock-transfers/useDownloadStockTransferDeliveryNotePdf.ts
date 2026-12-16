import { type UseMutationOptions, useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { downloadStockTransferDeliveryNotePdf } from '@/services/site/stock-transfers.service';

// Downloads an issue's delivery note on demand
export function useDownloadStockTransferDeliveryNotePdf(
  options?: Omit<UseMutationOptions<Blob, AxiosError, string>, 'mutationFn'>,
) {
  return useMutation<Blob, AxiosError, string>({
    ...options,
    mutationFn: downloadStockTransferDeliveryNotePdf,
  });
}
