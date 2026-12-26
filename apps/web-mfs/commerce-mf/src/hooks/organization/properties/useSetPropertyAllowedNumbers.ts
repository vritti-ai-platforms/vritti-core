import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetPropertyAllowedNumbersData } from '@/schemas/properties';
import { setPropertyAllowedNumbers } from '@/services/organization/properties.service';

// Replaces the numbers a number property offers and refreshes every screen and picker showing them
export function useSetPropertyAllowedNumbers(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetPropertyAllowedNumbersData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetPropertyAllowedNumbersData>({
    ...options,
    mutationFn: setPropertyAllowedNumbers,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.propertyAllowedNumbers, Tables.properties]);
      options?.onSuccess?.(...args);
    },
  });
}
