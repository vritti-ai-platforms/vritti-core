import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, type Table, Tables } from '@/hooks/shared/invalidation';
import type {
  AddSupplierItemPayload,
  BulkSetSupplierItemDefaultLeadTimePayload,
  BulkSetSupplierItemMinOrderPayload,
  SupplierItemData,
  UpdateSupplierItemVars,
} from '@/schemas/suppliers';
import {
  addSupplierItem,
  bulkSetSupplierItemDefaultLeadTime,
  bulkSetSupplierItemMinOrder,
  unlinkSupplierItem,
  updateSupplierItem,
} from '@/services/organization/suppliers.service';

type Options<TData, TVars> = Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>;

// Runs a supplier item command and refreshes whatever reads the tables it writes
function useSupplierItemCommand<TData, TVars>(
  mutationFn: (vars: TVars) => Promise<TData>,
  tables: readonly Table[],
  options?: Options<TData, TVars>,
) {
  const queryClient = useQueryClient();
  return useMutation<TData, AxiosError, TVars>({
    ...options,
    mutationFn,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, tables);
      options?.onSuccess?.(...args);
    },
  });
}

// Adds an item the supplier sells
export function useAddSupplierItem(
  supplierId: string,
  options?: Options<CreateResponse<SupplierItemData>, AddSupplierItemPayload>,
) {
  return useSupplierItemCommand((data) => addSupplierItem({ supplierId, data }), [Tables.supplierItems], options);
}

// Updates a supplier item; sites following its lead time take the new one
export function useUpdateSupplierItem(supplierId: string, options?: Options<SuccessResponse, UpdateSupplierItemVars>) {
  return useSupplierItemCommand(
    ({ itemId, data }) => updateSupplierItem({ supplierId, itemId, data }),
    [Tables.supplierItems, Tables.inventoryItemSourcingRules],
    options,
  );
}

// Sets (or clears) the minimum order of several supplier items
export function useBulkSetSupplierItemMinOrder(
  supplierId: string,
  options?: Options<SuccessResponse, BulkSetSupplierItemMinOrderPayload>,
) {
  return useSupplierItemCommand(
    (data) => bulkSetSupplierItemMinOrder({ supplierId, data }),
    [Tables.supplierItems],
    options,
  );
}

// Sets the default lead time of several supplier items; sites following it take it too
export function useBulkSetSupplierItemDefaultLeadTime(
  supplierId: string,
  options?: Options<SuccessResponse, BulkSetSupplierItemDefaultLeadTimePayload>,
) {
  return useSupplierItemCommand(
    (data) => bulkSetSupplierItemDefaultLeadTime({ supplierId, data }),
    [Tables.supplierItems, Tables.inventoryItemSourcingRules],
    options,
  );
}

// Removes an item from a supplier, with its setup at every site
export function useUnlinkSupplierItem(supplierId: string, options?: Options<SuccessResponse, string>) {
  return useSupplierItemCommand(
    (itemId) => unlinkSupplierItem({ supplierId, itemId }),
    [Tables.supplierItems, Tables.inventoryItemSourcingRules],
    options,
  );
}
