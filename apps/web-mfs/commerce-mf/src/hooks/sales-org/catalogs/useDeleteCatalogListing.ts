import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { deleteCatalogListing } from '@/services/sales-org/catalogs.service';

export function useDeleteCatalogListing(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: deleteCatalogListing,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.catalogListings]);
      options?.onSuccess?.(...args);
    },
  });
}
