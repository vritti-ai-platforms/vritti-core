import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { addCatalogCategoryListings } from '@/services/sales-org/catalogs.service';

type Vars = { catalogId: string; categoryId: string };

export function useAddCatalogCategoryListings(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: addCatalogCategoryListings,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.catalogListings]);
      options?.onSuccess?.(...args);
    },
  });
}
