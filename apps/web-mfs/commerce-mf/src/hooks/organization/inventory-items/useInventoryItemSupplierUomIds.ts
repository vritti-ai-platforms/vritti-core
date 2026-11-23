import { skipToken, useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { getInventoryItemSupplierUomIds } from '@/services/organization/inventory-items.service';
import { ORG_INVENTORY_ITEM_SUPPLIER_UOMS_KEY } from './keys';

// Fetches the ids of the units a supplier sells the item in; idle until both are known
export function useInventoryItemSupplierUomIds(inventoryItemId: string | undefined, supplierId: string | undefined) {
  return useQuery<string[], AxiosError>({
    queryKey: ORG_INVENTORY_ITEM_SUPPLIER_UOMS_KEY(inventoryItemId ?? '', supplierId ?? ''),
    queryFn:
      inventoryItemId && supplierId ? () => getInventoryItemSupplierUomIds(inventoryItemId, supplierId) : skipToken,
  });
}
