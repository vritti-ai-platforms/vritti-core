import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpsertPropertyValuesData } from '@/schemas/properties';
import { upsertPropertyValues } from '@/services/organization/properties.service';

// Replaces a value list property's values and refreshes every screen showing them
export function useUpsertPropertyValues(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpsertPropertyValuesData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpsertPropertyValuesData>({
    ...options,
    mutationFn: upsertPropertyValues,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.propertyValues, Tables.properties, Tables.offeringVariants]);
      options?.onSuccess?.(...args);
    },
  });
}
