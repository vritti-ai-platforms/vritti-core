import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, type Table, Tables } from '@/hooks/shared/invalidation';
import type {
  CreatedSupplierLegalEntity,
  CreateSupplierLegalEntityPayload,
  SetSupplierLegalEntityActiveVars,
  SetSupplierLegalEntityPaymentBlockedVars,
  SetSupplierLegalEntityPostingBlockedVars,
  UpdateSupplierLegalEntityVars,
} from '@/schemas/supplier-legal-entities';
import {
  createSupplierLegalEntity,
  deleteSupplierLegalEntity,
  setSupplierLegalEntityActive,
  setSupplierLegalEntityPaymentBlocked,
  setSupplierLegalEntityPostingBlocked,
  updateSupplierLegalEntity,
} from '@/services/legal-entity/suppliers.service';

type Options<TData, TVars> = Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>;

const WRITES: readonly Table[] = [Tables.supplierLegalEntities];

// Runs a supplier legal-entity command and refreshes whatever reads the supplier's legal-entity data
function useSupplierLegalEntityCommand<TData, TVars>(
  mutationFn: (vars: TVars) => Promise<TData>,
  options?: Options<TData, TVars>,
) {
  const queryClient = useQueryClient();
  return useMutation<TData, AxiosError, TVars>({
    ...options,
    mutationFn,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, WRITES);
      options?.onSuccess?.(...args);
    },
  });
}

// Extends a supplier of the organization to the legal entity
export function useCreateSupplierLegalEntity(
  options?: Options<CreateResponse<CreatedSupplierLegalEntity>, CreateSupplierLegalEntityPayload>,
) {
  return useSupplierLegalEntityCommand(createSupplierLegalEntity, options);
}

// Updates a supplier's invoice terms without a PO, payment method and pay-to bank account
export function useUpdateSupplierLegalEntity(options?: Options<SuccessResponse, UpdateSupplierLegalEntityVars>) {
  return useSupplierLegalEntityCommand(updateSupplierLegalEntity, options);
}

// Activates or deactivates a supplier in the legal entity
export function useSetSupplierLegalEntityActive(options?: Options<SuccessResponse, SetSupplierLegalEntityActiveVars>) {
  return useSupplierLegalEntityCommand(setSupplierLegalEntityActive, options);
}

// Holds or releases payments to a supplier
export function useSetSupplierLegalEntityPaymentBlocked(
  options?: Options<SuccessResponse, SetSupplierLegalEntityPaymentBlockedVars>,
) {
  return useSupplierLegalEntityCommand(setSupplierLegalEntityPaymentBlocked, options);
}

// Blocks or unblocks posting a supplier's invoices and payments in the legal entity
export function useSetSupplierLegalEntityPostingBlocked(
  options?: Options<SuccessResponse, SetSupplierLegalEntityPostingBlockedVars>,
) {
  return useSupplierLegalEntityCommand(setSupplierLegalEntityPostingBlocked, options);
}

// Removes a supplier from the legal entity
export function useDeleteSupplierLegalEntity(options?: Options<SuccessResponse, string>) {
  return useSupplierLegalEntityCommand(deleteSupplierLegalEntity, options);
}
