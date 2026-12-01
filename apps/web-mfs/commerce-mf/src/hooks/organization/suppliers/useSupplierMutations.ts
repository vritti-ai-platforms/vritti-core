import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, type Table, Tables } from '@/hooks/shared/invalidation';
import type {
  BulkSetSupplierActiveVars,
  CreatedSupplier,
  CreateSupplierPayload,
  SetSupplierActiveVars,
  SetSupplierPostingBlockedVars,
  SetSupplierPurchasingBlockedVars,
  UpdateSupplierVars,
} from '@/schemas/suppliers';
import {
  bulkSetSupplierActive,
  createSupplier,
  deleteSupplier,
  setSupplierActive,
  setSupplierPostingBlocked,
  setSupplierPurchasingBlocked,
  updateSupplier,
} from '@/services/organization/suppliers.service';

type Options<TData, TVars> = Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>;

// Runs a supplier command and refreshes whatever reads the tables it writes
function useSupplierCommand<TData, TVars>(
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

// Creates a supplier of the organization
export function useCreateSupplier(options?: Options<CreateResponse<CreatedSupplier>, CreateSupplierPayload>) {
  return useSupplierCommand(createSupplier, [Tables.suppliers], options);
}

// Updates a supplier's code and notes
export function useUpdateSupplier(options?: Options<SuccessResponse, UpdateSupplierVars>) {
  return useSupplierCommand(updateSupplier, [Tables.suppliers], options);
}

// Activates or deactivates a supplier
export function useSetSupplierActive(options?: Options<SuccessResponse, SetSupplierActiveVars>) {
  return useSupplierCommand(setSupplierActive, [Tables.suppliers], options);
}

// Activates or deactivates several suppliers at once
export function useBulkSetSupplierActive(options?: Options<SuccessResponse, BulkSetSupplierActiveVars>) {
  return useSupplierCommand(bulkSetSupplierActive, [Tables.suppliers], options);
}

// Blocks or unblocks buying from a supplier in every purchasing organization
export function useSetSupplierPurchasingBlocked(options?: Options<SuccessResponse, SetSupplierPurchasingBlockedVars>) {
  return useSupplierCommand(setSupplierPurchasingBlocked, [Tables.suppliers], options);
}

// Blocks or unblocks posting a supplier's invoices and payments in every legal entity
export function useSetSupplierPostingBlocked(options?: Options<SuccessResponse, SetSupplierPostingBlockedVars>) {
  return useSupplierCommand(setSupplierPostingBlocked, [Tables.suppliers], options);
}

// Deletes a supplier nothing references
export function useDeleteSupplier(options?: Options<SuccessResponse, string>) {
  return useSupplierCommand(deleteSupplier, [Tables.suppliers], options);
}
