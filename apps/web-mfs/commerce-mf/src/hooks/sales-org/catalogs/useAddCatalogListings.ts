import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { addCatalogListings } from '@/services/sales-org/catalogs.service';

type Vars = { catalogId: string; offeringVariantIds: string[] };

export function useAddCatalogListings(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: addCatalogListings,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.catalogListings]);
      options?.onSuccess?.(...args);
    },
  });
}
