import { type UseMutationOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type {
  DeleteSitePurchasingDataPayload,
  SetSitePurchasingDataPayload,
  SupplierItemPurchasingDataTableResponse,
} from '@/schemas/suppliers';
import {
  deletePurchasingData,
  getPurchasingDataTable,
  setPurchasingData,
} from '@/services/site/inventory-items.service';
import { INVENTORY_ITEM_PURCHASING_DATA_KEY } from './keys';

type Options<TVars> = Omit<UseMutationOptions<SuccessResponse, AxiosError, TVars>, 'mutationFn'>;

// Sets the site's own lead time and order quantities for one of the item's supplier items
export function useSetPurchasingData(
  inventoryItemId: string,
  supplierItemId: string,
  options?: Options<SetSitePurchasingDataPayload>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetSitePurchasingDataPayload>({
    ...options,
    mutationFn: (data) => setPurchasingData(inventoryItemId, supplierItemId, data),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.supplierItems]);
      options?.onSuccess?.(...args);
    },
  });
}

// Fetches the item's supplier items with their price, lead time and order quantities at the site in the table's purchasing
// org; self-gated on the purchasing data view permission
export function usePurchasingDataTable(inventoryItemId: string) {
  const { available } = usePermission(SITE_INVENTORY_ITEMS.purchasingData.view);
  return useQuery<SupplierItemPurchasingDataTableResponse, AxiosError>({
    queryKey: INVENTORY_ITEM_PURCHASING_DATA_KEY(inventoryItemId),
    queryFn: () => getPurchasingDataTable(inventoryItemId),
    enabled: available && !!inventoryItemId,
  });
}

// Removes the site's own lead time and order quantities for one of the item's supplier items
export function useDeletePurchasingData(
  inventoryItemId: string,
  supplierItemId: string,
  options?: Options<DeleteSitePurchasingDataPayload>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, DeleteSitePurchasingDataPayload>({
    ...options,
    mutationFn: (data) => deletePurchasingData(inventoryItemId, supplierItemId, data),
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.supplierItems]);
      options?.onSuccess?.(...args);
    },
  });
}
