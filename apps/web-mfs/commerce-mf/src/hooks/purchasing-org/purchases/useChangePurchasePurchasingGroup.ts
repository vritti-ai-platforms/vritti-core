import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ChangePurchasePurchasingGroupPayload } from '@/schemas/purchases';
import { changePurchasePurchasingGroup } from '@/services/purchasing-org/purchases.service';

// Moves an open purchase to another purchasing group, then refreshes the purchase and its actions
export function useChangePurchasePurchasingGroup(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, ChangePurchasePurchasingGroupPayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, ChangePurchasePurchasingGroupPayload>({
    ...options,
    mutationFn: changePurchasePurchasingGroup,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchases]);
      options?.onSuccess?.(...args);
    },
  });
}
