import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { deleteCatalogPriceRecord } from '@/services/sales-org/catalogs.service';

export function useDeleteCatalogPriceRecord(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deleteCatalogPriceRecord,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.catalogPriceRecords]);
      options?.onSuccess?.(...args);
    },
  });
}
