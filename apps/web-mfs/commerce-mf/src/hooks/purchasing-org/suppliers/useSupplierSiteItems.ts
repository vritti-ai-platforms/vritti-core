import { useQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { Tables } from '@/hooks/shared/invalidation';
import type {
  AddSupplierSiteItemPayload,
  BulkSetSupplierSiteItemPreferredPayload,
  SupplierSiteItemRow,
  SupplierSiteItemsTableResponse,
  UpdateSupplierSiteItemVars,
} from '@/schemas/suppliers';
import {
  addSupplierSiteItem,
  bulkSetSupplierSiteItemPreferred,
  deleteSupplierSiteItem,
  getSupplierSiteItemsTable,
  updateSupplierSiteItem,
} from '@/services/purchasing-org/suppliers.service';
import { type CommandOptions, useSupplierCommand } from './command';
import { PO_SUPPLIER_ITEM_KEY, PO_SUPPLIER_SITE_ITEMS_TABLE_KEY } from './keys';

const ITEM_ID_INDEX = PO_SUPPLIER_ITEM_KEY('', '').length - 1;

// Fetches the sites of the purchasing organization a supplier item is set up at; self-gates on the site items view
// permission
export function useSupplierSiteItemsTable(supplierId: string, itemId: string) {
  const { available } = usePermission(PO_SUPPLIERS.siteItems.view);
  return useQuery<SupplierSiteItemsTableResponse, AxiosError>({
    queryKey: PO_SUPPLIER_SITE_ITEMS_TABLE_KEY(supplierId, itemId),
    queryFn: () => getSupplierSiteItemsTable(supplierId, itemId),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[ITEM_ID_INDEX] === itemId ? previous : undefined,
    enabled: !!supplierId && !!itemId && available,
  });
}

// Sets a supplier item up at a site of the purchasing organization
export function useAddSupplierSiteItem(
  supplierId: string,
  itemId: string,
  options?: CommandOptions<CreateResponse<SupplierSiteItemRow>, AddSupplierSiteItemPayload>,
) {
  return useSupplierCommand(
    (data) => addSupplierSiteItem({ supplierId, itemId, data }),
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
