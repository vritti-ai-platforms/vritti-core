import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { PurchasingGroupPayload } from '@/schemas/purchasing-groups';
import { updatePurchasingGroup } from '@/services/organization/purchasing-groups.service';

interface Vars {
  id: string;
  data: PurchasingGroupPayload;
}

// Updates a purchasing group and refreshes every reader of it
export function useUpdatePurchasingGroup(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Vars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Vars>({
    ...options,
    mutationFn: updatePurchasingGroup,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchasingGroups]);
      options?.onSuccess?.(...args);
    },
  });
}
