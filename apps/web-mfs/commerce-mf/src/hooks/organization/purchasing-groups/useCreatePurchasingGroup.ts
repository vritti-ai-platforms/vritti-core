import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedPurchasingGroup, PurchasingGroupPayload } from '@/schemas/purchasing-groups';
import { createPurchasingGroup } from '@/services/organization/purchasing-groups.service';

// Creates a purchasing group and refreshes the table and the pickers
export function useCreatePurchasingGroup(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedPurchasingGroup>, AxiosError, PurchasingGroupPayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedPurchasingGroup>, AxiosError, PurchasingGroupPayload>({
    ...options,
    mutationFn: createPurchasingGroup,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchasingGroups]);
      options?.onSuccess?.(...args);
    },
  });
}
