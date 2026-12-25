import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdateCatalogFormData } from '@/schemas/catalogs';
import { updateCatalog } from '@/services/sales-org/catalogs.service';

type Vars = { id: string; data: UpdateCatalogFormData };

export function useUpdateCatalog(options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: updateCatalog,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.catalogs]);
      options?.onSuccess?.(...args);
    },
  });
}
