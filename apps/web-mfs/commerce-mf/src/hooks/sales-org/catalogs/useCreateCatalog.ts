import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CatalogCreated, CreateCatalogFormData } from '@/schemas/catalogs';
import { createCatalog } from '@/services/sales-org/catalogs.service';

export function useCreateCatalog(
  options?: Omit<UseMutationOptions<CatalogCreated, AxiosError, CreateCatalogFormData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CatalogCreated, AxiosError, CreateCatalogFormData>({
    ...options,
    mutationFn: createCatalog,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.catalogs]);
      options?.onSuccess?.(...args);
    },
  });
}
