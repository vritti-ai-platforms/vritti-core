import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetItemSiteSupplierItemsRequiredVars } from '@/schemas/purchases';
import { setItemSiteSupplierItemsRequired } from '@/services/purchasing-org/purchases.service';

// Ties buying an item at one of the purchasing organization's sites to its source list there, or leaves it to the site's
// rule
export function useSetItemSiteSupplierItemsRequired(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetItemSiteSupplierItemsRequiredVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetItemSiteSupplierItemsRequiredVars>({
    ...options,
    mutationFn: setItemSiteSupplierItemsRequired,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.inventoryItemSites]);
      options?.onSuccess?.(...args);
    },
  });
}
