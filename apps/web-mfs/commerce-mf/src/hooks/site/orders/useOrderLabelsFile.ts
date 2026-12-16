import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OrderLabelsFileVars } from '@/schemas/orders';
import { getOrderLabelsFile } from '@/services/site/orders.service';

// Fetches the labels of the selected orders as one file when asked, since a courier's label link is short-lived
export function useOrderLabelsFile(
  options?: Omit<UseMutationOptions<Blob, AxiosError, OrderLabelsFileVars>, 'mutationFn'>,
) {
  return useMutation<Blob, AxiosError, OrderLabelsFileVars>({
    ...options,
    mutationFn: getOrderLabelsFile,
  });
}
