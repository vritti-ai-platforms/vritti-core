import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { Tables } from '@/hooks/shared/invalidation';
import type {
  BulkSetSupplierItemPurchasingDataPayload,
  DeleteSupplierItemPurchasingDataPayload,
  SetSupplierItemPurchasingDataPayload,
  SupplierItemPurchasingDataTableResponse,
} from '@/schemas/suppliers';
import {
  bulkSetSupplierItems,
  deleteSupplierItems,
  getSupplierItemsTable,
  setSupplierItem,
} from '@/services/purchasing-org/suppliers.service';
import { type CommandOptions, useSupplierCommand } from './command';
import { PO_SUPPLIER_ITEMS_TABLE_KEY } from './keys';

// Sets a supplier item's own lead time and minimum order in the purchasing organization
export function useSetSupplierItem(
  supplierId: string,
  itemId: string,
  options?: CommandOptions<SuccessResponse, SetSupplierItemPurchasingDataPayload>,
) {
  return useSupplierCommand(
    (data) => setSupplierItem({ supplierId, itemId, data }),
    [Tables.supplierItems, Tables.inventoryItemSourcingRules],
    options,
  );
}

// Fetches the supplier's items with their purchasing data at the table's level; self-gated on view
export function useSupplierItemsTable(supplierId: string) {
  const { available } = usePermission(PO_SUPPLIERS.items.view);
  return useQuery<SupplierItemPurchasingDataTableResponse, AxiosError>({
    queryKey: PO_SUPPLIER_ITEMS_TABLE_KEY(supplierId),
    queryFn: () => getSupplierItemsTable(supplierId),
    placeholderData: keepPreviousData,
    enabled: !!supplierId && available,
  });
}

// Sets the supplier's items' own lead time or minimum order, for every site or one site
export function useBulkSetSupplierItems(
  supplierId: string,
  options?: CommandOptions<SuccessResponse, BulkSetSupplierItemPurchasingDataPayload>,
) {
  return useSupplierCommand((data) => bulkSetSupplierItems({ supplierId, data }), [Tables.supplierItems], options);
}

// Removes the supplier's items' purchasing data records, each at one site or every site, so their values fall back
export function useDeleteSupplierItems(
  supplierId: string,
  options?: CommandOptions<SuccessResponse, DeleteSupplierItemPurchasingDataPayload>,
) {
  return useSupplierCommand(
    (data) => deleteSupplierItems({ supplierId, data }),
    [Tables.supplierItems, Tables.inventoryItemSourcingRules],
    options,
  );
}
