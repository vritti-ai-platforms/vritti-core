import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { AddCategoryPropertyData } from '@/schemas/categories';
import { addCategoryProperty } from '@/services/organization/categories.service';

// Attaches a property to a category and refreshes its offerings
export function useAddCategoryProperty(
  options?: Omit<UseMutationOptions<CreateResponse<{ id: string }>, AxiosError, AddCategoryPropertyData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<{ id: string }>, AxiosError, AddCategoryPropertyData>({
    ...options,
    mutationFn: addCategoryProperty,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.categoryProperties, Tables.offeringVariants]);
      options?.onSuccess?.(...args);
    },
  });
}
