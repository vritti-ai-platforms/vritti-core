import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetItemSiteSourcingRulesRequiredVars } from '@/schemas/purchases';
import { setItemSiteSourcingRulesRequired } from '@/services/purchasing-org/purchases.service';

// Requires sourcing rules for an item at a site, or leaves it to the site's rule
export function useSetItemSiteSourcingRulesRequired(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetItemSiteSourcingRulesRequiredVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetItemSiteSourcingRulesRequiredVars>({
    ...options,
    mutationFn: setItemSiteSourcingRulesRequired,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.inventoryItemSites]);
      options?.onSuccess?.(...args);
    },
  });
}
