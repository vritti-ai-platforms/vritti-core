import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { RemoveCategoryPropertyData } from '@/schemas/categories';
import { removeCategoryProperty } from '@/services/organization/categories.service';

// Takes a property off a category and refreshes its offerings
export function useRemoveCategoryProperty(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, RemoveCategoryPropertyData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, RemoveCategoryPropertyData>({
    ...options,
    mutationFn: removeCategoryProperty,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.categoryProperties, Tables.offeringVariants]);
      options?.onSuccess?.(...args);
    },
  });
}
