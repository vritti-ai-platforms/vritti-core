import { keepPreviousData, queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { Tables } from '@/hooks/shared/invalidation';
import type {
  AddSupplierItemPricePayload,
  SupplierItemPriceHistory,
  SupplierItemPriceRow,
  SupplierPricesTableResponse,
  UpdateSupplierItemPriceVars,
} from '@/schemas/suppliers';
import {
  addSupplierItemPrice,
  deleteSupplierItemPrice,
  getSupplierItemPriceHistory,
  getSupplierPricesTable,
  updateSupplierItemPrice,
} from '@/services/purchasing-org/suppliers.service';
import { type CommandOptions, useSupplierCommand } from './command';
import { PO_SUPPLIER_ITEM_PRICE_HISTORY_KEY, PO_SUPPLIER_PRICES_TABLE_KEY } from './keys';

// Fetches the prices of the supplier's items in the purchasing organization, narrowed by the table's context; self-gates
// on the prices view permission
export function useSupplierPricesTable(supplierId: string) {
  const { available } = usePermission(PO_SUPPLIERS.prices.view);
  return useQuery<SupplierPricesTableResponse, AxiosError>({
    queryKey: PO_SUPPLIER_PRICES_TABLE_KEY(supplierId),
    queryFn: () => getSupplierPricesTable(supplierId),
    placeholderData: keepPreviousData,
    enabled: !!supplierId && available,
  });
}

// The price history's query options for one supplier item, waiting until one is picked — `useChart` runs them once the
// context bar has settled; self-gates on the price view permission
export function useSupplierItemPriceHistoryQuery(supplierId: string, itemId: string | undefined) {
  const { available } = usePermission(PO_SUPPLIERS.prices.view);
  return queryOptions<SupplierItemPriceHistory, AxiosError>({
    queryKey: PO_SUPPLIER_ITEM_PRICE_HISTORY_KEY(supplierId, itemId),
    queryFn: itemId ? () => getSupplierItemPriceHistory(supplierId, itemId) : skipToken,
    placeholderData: keepPreviousData,
    enabled: !!supplierId && !!itemId && available,
  });
}

// Adds a price of the purchasing organization for one of the supplier's items, or an override at a site of it
export function useAddSupplierItemPrice(
  supplierId: string,
  options?: CommandOptions<
    CreateResponse<SupplierItemPriceRow[]>,
    { itemId: string; data: AddSupplierItemPricePayload }
  >,
) {
  return useSupplierCommand(
    ({ itemId, data }) => addSupplierItemPrice({ supplierId, itemId, data }),
    [Tables.supplierItemPrices, Tables.inventoryItemSourcingRules],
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
