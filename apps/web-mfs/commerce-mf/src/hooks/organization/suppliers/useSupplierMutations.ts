import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, type Table, Tables } from '@/hooks/shared/invalidation';
import type { CreatedSupplierLegalEntity, CreateOrgSupplierLegalEntityVars } from '@/schemas/supplier-legal-entities';
import type {
  CreatedSupplierPurchasingOrg,
  CreateOrgSupplierPurchasingOrgVars,
} from '@/schemas/supplier-purchasing-orgs';
import type {
  AddSupplierOrderContactVars,
  BulkSetSupplierActiveVars,
  CreatedSupplier,
  CreateSupplierPayload,
  SetSupplierActiveVars,
  SetSupplierPostingBlockedVars,
  SetSupplierPurchasingBlockedVars,
  UpdateSupplierVars,
} from '@/schemas/suppliers';
import {
  addSupplierOrderContact,
  bulkSetSupplierActive,
  createSupplier,
  createSupplierLegalEntity,
  createSupplierPurchasingOrg,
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

// Gives one of the supplier company's contacts the Ordering function; its Order Contact tab refreshes
export function useAddSupplierOrderContact(options?: Options<SuccessResponse, AddSupplierOrderContactVars>) {
  return useSupplierCommand(addSupplierOrderContact, [Tables.partyFunctions], options);
}

// Extends a supplier to a purchasing organization of the org; its Purchasing Orgs tab and counts refresh
export function useCreateSupplierPurchasingOrg(
  options?: Options<CreateResponse<CreatedSupplierPurchasingOrg>, CreateOrgSupplierPurchasingOrgVars>,
) {
  return useSupplierCommand(createSupplierPurchasingOrg, [Tables.supplierPurchasingOrgs], options);
}

// Extends a supplier to a legal entity of the org; its Legal Entities tab and counts refresh
export function useCreateSupplierLegalEntity(
  options?: Options<CreateResponse<CreatedSupplierLegalEntity>, CreateOrgSupplierLegalEntityVars>,
) {
  return useSupplierCommand(createSupplierLegalEntity, [Tables.supplierLegalEntities], options);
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
