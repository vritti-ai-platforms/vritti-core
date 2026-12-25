import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CatalogPriceRecordUpdatePayload } from '@/schemas/catalogs';
import { updateCatalogPriceRecord } from '@/services/sales-org/catalogs.service';

type Vars = { id: string; data: CatalogPriceRecordUpdatePayload };

export function useUpdateCatalogPriceRecord(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: updateCatalogPriceRecord,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.catalogPriceRecords]);
      options?.onSuccess?.(...args);
    },
  });
}
