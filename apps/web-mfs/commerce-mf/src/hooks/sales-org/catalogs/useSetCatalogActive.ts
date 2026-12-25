import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { setCatalogActive } from '@/services/sales-org/catalogs.service';

type Vars = { id: string; isActive: boolean };

export function useSetCatalogActive(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: setCatalogActive,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.catalogs]);
      options?.onSuccess?.(...args);
    },
  });
}
