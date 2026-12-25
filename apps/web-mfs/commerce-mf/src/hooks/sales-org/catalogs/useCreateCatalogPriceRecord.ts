import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CatalogCreated, CatalogPriceRecordPayload } from '@/schemas/catalogs';
import { createCatalogPriceRecord } from '@/services/sales-org/catalogs.service';

type Vars = { catalogId: string; data: CatalogPriceRecordPayload };

export function useCreateCatalogPriceRecord(
  options?: Omit<UseMutationOptions<CatalogCreated, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CatalogCreated, AxiosError, Vars>({
    ...options,
    mutationFn: createCatalogPriceRecord,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.catalogPriceRecords]);
      options?.onSuccess?.(...args);
    },
  });
}
