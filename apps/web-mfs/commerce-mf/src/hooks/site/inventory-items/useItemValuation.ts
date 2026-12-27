import { type UseMutationOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ItemValuationData, SetItemValuationFormData, SiteValuationDefault } from '@/schemas/item-valuation';
import { getItemValuation, getSiteValuationDefault, setItemValuation } from '@/services/site/inventory-items.service';
import { INVENTORY_ITEM_VALUATION_KEY, SITE_VALUATION_DEFAULT_KEY } from './keys';

type SetValuationVariables = { inventoryItemId: string; data: SetItemValuationFormData };

// Fetches an item's price control and valuation price at the current site once the site carries it; self-gates on
// the site setup view
export function useItemValuation(inventoryItemId: string, carried: boolean) {
  const { available } = usePermission(SITE_INVENTORY_ITEMS.setup.view);
  return useQuery<ItemValuationData, AxiosError>({
    queryKey: INVENTORY_ITEM_VALUATION_KEY(inventoryItemId),
    queryFn: () => getItemValuation(inventoryItemId),
    enabled: available && carried,
  });
}

// Fetches the price control an item added to the current site starts with; self-gates on the site setup view
export function useSiteValuationDefault() {
  const { available } = usePermission(SITE_INVENTORY_ITEMS.setup.view);
  return useQuery<SiteValuationDefault, AxiosError>({
    queryKey: SITE_VALUATION_DEFAULT_KEY,
    queryFn: getSiteValuationDefault,
    enabled: available,
  });
}

// Sets an item's price control and valuation price at the current site
export function useSetItemValuation(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetValuationVariables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetValuationVariables>({
    ...options,
    mutationFn: ({ inventoryItemId, data }) => setItemValuation(inventoryItemId, data),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.inventoryItemSites]);
      options?.onSuccess?.(...args);
    },
  });
}
