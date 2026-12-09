import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { Tables } from '@/hooks/shared/invalidation';
import type {
  AddSupplierSiteItemPayload,
  BulkSetSupplierSiteItemPreferredPayload,
  SupplierSiteItemRow,
  SupplierSourceListTableResponse,
  UpdateSupplierSiteItemVars,
} from '@/schemas/suppliers';
import {
  addSupplierSiteItem,
  bulkSetSupplierSiteItemPreferred,
  deleteSupplierSiteItem,
  getSupplierSourceListTable,
  updateSupplierSiteItem,
} from '@/services/purchasing-org/suppliers.service';
import { type CommandOptions, useSupplierCommand } from './command';
import { PO_SUPPLIER_SOURCE_LIST_TABLE_KEY } from './keys';

// Fetches the supplier's source list across its items, narrowed by the table's context; self-gates on the source list view
// permission
export function useSupplierSourceListTable(supplierId: string) {
  const { available } = usePermission(PO_SUPPLIERS.siteItems.view);
  return useQuery<SupplierSourceListTableResponse, AxiosError>({
    queryKey: PO_SUPPLIER_SOURCE_LIST_TABLE_KEY(supplierId),
    queryFn: () => getSupplierSourceListTable(supplierId),
    placeholderData: keepPreviousData,
    enabled: !!supplierId && available,
  });
}

// Puts one of the supplier's items on the source list of a site of the purchasing organization
export function useAddSupplierSiteItem(
  supplierId: string,
  options?: CommandOptions<CreateResponse<SupplierSiteItemRow>, { itemId: string; data: AddSupplierSiteItemPayload }>,
) {
  return useSupplierCommand(
    ({ itemId, data }) => addSupplierSiteItem({ supplierId, itemId, data }),
    [Tables.supplierSiteItems],
    options,
  );
}

// Updates a supplier item's preference and lead time at one site
export function useUpdateSupplierSiteItem(
  supplierId: string,
  itemId: string,
  options?: CommandOptions<SuccessResponse, UpdateSupplierSiteItemVars>,
) {
  return useSupplierCommand(
    ({ supplierSiteItemId, data }) => updateSupplierSiteItem({ supplierId, itemId, supplierSiteItemId, data }),
    [Tables.supplierSiteItems],
    options,
  );
}

// Marks supplier items preferred (or not) at the chosen sites
export function useBulkSetSupplierSiteItemPreferred(
  supplierId: string,
  options?: CommandOptions<SuccessResponse, BulkSetSupplierSiteItemPreferredPayload>,
) {
  return useSupplierCommand(
    (data) => bulkSetSupplierSiteItemPreferred({ supplierId, data }),
    [Tables.supplierSiteItems],
    options,
  );
}

// Removes a supplier item from a site
export function useDeleteSupplierSiteItem(
  supplierId: string,
  itemId: string,
  options?: CommandOptions<SuccessResponse, string>,
) {
  return useSupplierCommand(
    (supplierSiteItemId) => deleteSupplierSiteItem({ supplierId, itemId, supplierSiteItemId }),
    [Tables.supplierSiteItems],
    options,
  );
}
