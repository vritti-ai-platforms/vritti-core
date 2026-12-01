import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetItemSitePurchasingGroupVars } from '@/schemas/purchases';
import { setItemSitePurchasingGroup } from '@/services/purchasing-org/purchases.service';

// Sets or clears the purchasing group that buys an item for one of the purchasing organization's sites
export function useSetItemSitePurchasingGroup(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetItemSitePurchasingGroupVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetItemSitePurchasingGroupVars>({
    ...options,
    mutationFn: setItemSitePurchasingGroup,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.inventoryItemSites]);
      options?.onSuccess?.(...args);
    },
  });
}
