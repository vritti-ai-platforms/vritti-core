import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, type Table, Tables } from '@/hooks/shared/invalidation';
import type {
  CreatedSupplierLeEnrollment,
  CreateOrgSupplierLeEnrollmentVars,
  SetOrgSupplierLeEnrollmentActiveVars,
  SetOrgSupplierLeEnrollmentPaymentBlockedVars,
  SetOrgSupplierLeEnrollmentPostingBlockedVars,
  UpdateOrgSupplierLeEnrollmentVars,
} from '@/schemas/supplier-le-enrollments';
import type {
  CreatedSupplierPoEnrollment,
  CreateOrgSupplierPoEnrollmentVars,
  SetOrgSupplierPoEnrollmentActiveVars,
  SetOrgSupplierPoEnrollmentBlockedVars,
  UpdateOrgSupplierPoEnrollmentVars,
} from '@/schemas/supplier-po-enrollments';
import type {
  BulkSetSupplierActiveVars,
  CreatedSupplier,
  CreateInternalSupplierPayload,
  CreateSupplierPayload,
  SetSupplierActiveVars,
  SetSupplierPostingBlockedVars,
  SetSupplierPurchasingBlockedVars,
  UpdateSupplierVars,
} from '@/schemas/suppliers';
import {
  bulkSetSupplierActive,
  createInternalSupplier,
  createSupplier,
  createSupplierLeEnrollment,
  createSupplierPoEnrollment,
  deleteSupplier,
  setSupplierActive,
  setSupplierLeEnrollmentActive,
  setSupplierLeEnrollmentPaymentBlocked,
  setSupplierLeEnrollmentPostingBlocked,
  setSupplierPoEnrollmentActive,
  setSupplierPoEnrollmentPurchasingBlocked,
  setSupplierPostingBlocked,
  setSupplierPurchasingBlocked,
  updateSupplier,
  updateSupplierLeEnrollment,
  updateSupplierPoEnrollment,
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

// Makes a site of ours a supplier enrolled in purchasing organizations; every supplier list and picker refreshes
export function useCreateInternalSupplier(
  options?: Options<CreateResponse<CreatedSupplier>, CreateInternalSupplierPayload>,
) {
  return useSupplierCommand(createInternalSupplier, [Tables.suppliers, Tables.supplierPoEnrollments], options);
}

// Enrolls a supplier in a purchasing organization of the org; its Purchasing Orgs tab and counts refresh
export function useCreateSupplierPoEnrollment(
  options?: Options<CreateResponse<CreatedSupplierPoEnrollment>, CreateOrgSupplierPoEnrollmentVars>,
) {
  return useSupplierCommand(createSupplierPoEnrollment, [Tables.supplierPoEnrollments], options);
}

// Enrolls a supplier in a legal entity of the org; its Legal Entities tab and counts refresh
export function useCreateSupplierLeEnrollment(
  options?: Options<CreateResponse<CreatedSupplierLeEnrollment>, CreateOrgSupplierLeEnrollmentVars>,
) {
  return useSupplierCommand(createSupplierLeEnrollment, [Tables.supplierLeEnrollments], options);
}

// Replaces a supplier's buying terms in a purchasing organization of the org
export function useUpdateSupplierPoEnrollment(options?: Options<SuccessResponse, UpdateOrgSupplierPoEnrollmentVars>) {
  return useSupplierCommand(updateSupplierPoEnrollment, [Tables.supplierPoEnrollments], options);
}

// Activates or deactivates a supplier in a purchasing organization of the org
export function useSetSupplierPoEnrollmentActive(
  options?: Options<SuccessResponse, SetOrgSupplierPoEnrollmentActiveVars>,
) {
  return useSupplierCommand(setSupplierPoEnrollmentActive, [Tables.supplierPoEnrollments], options);
}

// Blocks or unblocks buying from a supplier in a purchasing organization of the org
export function useSetSupplierPoEnrollmentPurchasingBlocked(
  options?: Options<SuccessResponse, SetOrgSupplierPoEnrollmentBlockedVars>,
) {
  return useSupplierCommand(setSupplierPoEnrollmentPurchasingBlocked, [Tables.supplierPoEnrollments], options);
}

// Updates a supplier's default payment term, payment method and pay-to account in a legal entity of the org
export function useUpdateSupplierLeEnrollment(options?: Options<SuccessResponse, UpdateOrgSupplierLeEnrollmentVars>) {
  return useSupplierCommand(updateSupplierLeEnrollment, [Tables.supplierLeEnrollments], options);
}

// Activates or deactivates a supplier in a legal entity of the org
export function useSetSupplierLeEnrollmentActive(
  options?: Options<SuccessResponse, SetOrgSupplierLeEnrollmentActiveVars>,
) {
  return useSupplierCommand(setSupplierLeEnrollmentActive, [Tables.supplierLeEnrollments], options);
}

// Blocks or unblocks posting a supplier's invoices in a legal entity of the org
export function useSetSupplierLeEnrollmentPostingBlocked(
  options?: Options<SuccessResponse, SetOrgSupplierLeEnrollmentPostingBlockedVars>,
) {
  return useSupplierCommand(setSupplierLeEnrollmentPostingBlocked, [Tables.supplierLeEnrollments], options);
}

// Blocks or unblocks payments to a supplier in a legal entity of the org
export function useSetSupplierLeEnrollmentPaymentBlocked(
  options?: Options<SuccessResponse, SetOrgSupplierLeEnrollmentPaymentBlockedVars>,
) {
  return useSupplierCommand(setSupplierLeEnrollmentPaymentBlocked, [Tables.supplierLeEnrollments], options);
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
