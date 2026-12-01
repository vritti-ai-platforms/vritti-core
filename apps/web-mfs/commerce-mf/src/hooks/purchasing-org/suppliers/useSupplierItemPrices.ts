import { keepPreviousData, queryOptions, useQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { Tables } from '@/hooks/shared/invalidation';
import type {
  AddSupplierItemPricePayload,
  SupplierItemPriceHistory,
  SupplierItemPriceRow,
  SupplierItemPricesTableResponse,
  UpdateSupplierItemPriceVars,
} from '@/schemas/suppliers';
import {
  addSupplierItemPrice,
  deleteSupplierItemPrice,
  getSupplierItemPriceHistory,
  getSupplierItemPricesTable,
  updateSupplierItemPrice,
} from '@/services/purchasing-org/suppliers.service';
import { type CommandOptions, useSupplierCommand } from './command';
import { PO_SUPPLIER_ITEM_KEY, PO_SUPPLIER_ITEM_PRICE_HISTORY_KEY, PO_SUPPLIER_ITEM_PRICES_TABLE_KEY } from './keys';

const ITEM_ID_INDEX = PO_SUPPLIER_ITEM_KEY('', '').length - 1;

// Fetches a supplier item's price timeline in the purchasing organization, or at the site in the table's context; keeps
// the rows while the context changes, never another item's, and self-gates on the prices view permission
export function useSupplierItemPricesTable(supplierId: string, itemId: string) {
  const { available } = usePermission(PO_SUPPLIERS.prices.view);
  return useQuery<SupplierItemPricesTableResponse, AxiosError>({
    queryKey: PO_SUPPLIER_ITEM_PRICES_TABLE_KEY(supplierId, itemId),
    queryFn: () => getSupplierItemPricesTable(supplierId, itemId),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[ITEM_ID_INDEX] === itemId ? previous : undefined,
    enabled: !!supplierId && !!itemId && available,
  });
}

// The price history's query options — `useChart` runs them once the context bar has settled; self-gates on the price
// view permission
export function useSupplierItemPriceHistoryQuery(supplierId: string, itemId: string) {
  const { available } = usePermission(PO_SUPPLIERS.prices.view);
  return queryOptions<SupplierItemPriceHistory, AxiosError>({
    queryKey: PO_SUPPLIER_ITEM_PRICE_HISTORY_KEY(supplierId, itemId),
    queryFn: () => getSupplierItemPriceHistory(supplierId, itemId),
    placeholderData: keepPreviousData,
    enabled: !!supplierId && !!itemId && available,
  });
}

// Adds a price of the purchasing organization, or an override at each given site of it
export function useAddSupplierItemPrice(
  supplierId: string,
  itemId: string,
  options?: CommandOptions<CreateResponse<SupplierItemPriceRow[]>, AddSupplierItemPricePayload>,
) {
  return useSupplierCommand(
    (data) => addSupplierItemPrice({ supplierId, itemId, data }),
    [Tables.supplierItemPrices, Tables.supplierSiteItems],
    options,
  );
}

// Updates a price's amount, scheme or end date
export function useUpdateSupplierItemPrice(
  supplierId: string,
  itemId: string,
  options?: CommandOptions<SuccessResponse, UpdateSupplierItemPriceVars>,
) {
  return useSupplierCommand(
    ({ priceId, data }) => updateSupplierItemPrice({ supplierId, itemId, priceId, data }),
    [Tables.supplierItemPrices],
    options,
  );
}

// Deletes a price not yet in force
export function useDeleteSupplierItemPrice(
  supplierId: string,
  itemId: string,
  options?: CommandOptions<SuccessResponse, string>,
) {
  return useSupplierCommand(
    (priceId) => deleteSupplierItemPrice({ supplierId, itemId, priceId }),
    [Tables.supplierItemPrices],
    options,
  );
}
