import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetPropertyActiveData } from '@/schemas/properties';
import { setPropertyActive } from '@/services/organization/properties.service';

// Switches a property on or off and refreshes the table and the pickers
export function useSetPropertyActive(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetPropertyActiveData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetPropertyActiveData>({
    ...options,
    mutationFn: setPropertyActive,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.properties]);
      options?.onSuccess?.(...args);
    },
  });
}
