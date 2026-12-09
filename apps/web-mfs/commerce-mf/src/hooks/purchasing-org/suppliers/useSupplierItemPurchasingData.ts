import { useQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { Tables } from '@/hooks/shared/invalidation';
import type { SetSupplierItemPurchasingDataPayload, SupplierItemPurchasingData } from '@/schemas/suppliers';
import {
  getSupplierItemPurchasingData,
  setSupplierItemPurchasingData,
} from '@/services/purchasing-org/suppliers.service';
import { type CommandOptions, useSupplierCommand } from './command';
import { PO_SUPPLIER_ITEM_PURCHASING_DATA_KEY } from './keys';

// Fetches a supplier item's own lead time and minimum order in the purchasing organization, for every site (null) or one
// site; self-gates on the items view permission
export function useSupplierItemPurchasingData(supplierId: string, itemId: string, siteId: string | null) {
  const { available } = usePermission(PO_SUPPLIERS.items.view);
  return useQuery<SupplierItemPurchasingData, AxiosError>({
    queryKey: PO_SUPPLIER_ITEM_PURCHASING_DATA_KEY(supplierId, itemId, siteId),
    queryFn: () => getSupplierItemPurchasingData(supplierId, itemId, siteId),
    enabled: !!supplierId && !!itemId && available,
  });
}

// Sets a supplier item's own lead time and minimum order in the purchasing organization
export function useSetSupplierItemPurchasingData(
  supplierId: string,
  itemId: string,
  options?: CommandOptions<SuccessResponse, SetSupplierItemPurchasingDataPayload>,
) {
  return useSupplierCommand(
    (data) => setSupplierItemPurchasingData({ supplierId, itemId, data }),
    [Tables.supplierItems, Tables.supplierSiteItems],
    options,
  );
}
