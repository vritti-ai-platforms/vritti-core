import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, type Table, Tables } from '@/hooks/shared/invalidation';
import type {
  CreatedSupplierLeEnrollment,
  CreateSupplierLeEnrollmentPayload,
  SetSupplierLeEnrollmentActiveVars,
  SetSupplierLeEnrollmentPaymentBlockedVars,
  SetSupplierLeEnrollmentPostingBlockedVars,
  UpdateSupplierLeEnrollmentVars,
} from '@/schemas/supplier-le-enrollments';
import {
  createSupplierLeEnrollment,
  deleteSupplierLeEnrollment,
  setSupplierLeEnrollmentActive,
  setSupplierLeEnrollmentPaymentBlocked,
  setSupplierLeEnrollmentPostingBlocked,
  updateSupplierLeEnrollment,
} from '@/services/legal-entity/suppliers.service';

type Options<TData, TVars> = Omit<UseMutationOptions<TData, AxiosError, TVars>, 'mutationFn'>;

const WRITES: readonly Table[] = [Tables.supplierLeEnrollments];

// Runs a supplier legal-entity command and refreshes whatever reads the supplier's legal-entity data
function useSupplierLeEnrollmentCommand<TData, TVars>(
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

// Enrolls a supplier of the organization to the legal entity
export function useCreateSupplierLeEnrollment(
  options?: Options<CreateResponse<CreatedSupplierLeEnrollment>, CreateSupplierLeEnrollmentPayload>,
) {
  return useSupplierLeEnrollmentCommand(createSupplierLeEnrollment, options);
}

// Updates a supplier's invoice terms without a PO, payment method and pay-to bank account
export function useUpdateSupplierLeEnrollment(options?: Options<SuccessResponse, UpdateSupplierLeEnrollmentVars>) {
  return useSupplierLeEnrollmentCommand(updateSupplierLeEnrollment, options);
}

// Activates or deactivates a supplier in the legal entity
export function useSetSupplierLeEnrollmentActive(
  options?: Options<SuccessResponse, SetSupplierLeEnrollmentActiveVars>,
) {
  return useSupplierLeEnrollmentCommand(setSupplierLeEnrollmentActive, options);
}

// Holds or releases payments to a supplier
export function useSetSupplierLeEnrollmentPaymentBlocked(
  options?: Options<SuccessResponse, SetSupplierLeEnrollmentPaymentBlockedVars>,
) {
  return useSupplierLeEnrollmentCommand(setSupplierLeEnrollmentPaymentBlocked, options);
}

// Blocks or unblocks posting a supplier's invoices and payments in the legal entity
export function useSetSupplierLeEnrollmentPostingBlocked(
  options?: Options<SuccessResponse, SetSupplierLeEnrollmentPostingBlockedVars>,
) {
  return useSupplierLeEnrollmentCommand(setSupplierLeEnrollmentPostingBlocked, options);
}

// Removes a supplier from the legal entity
export function useDeleteSupplierLeEnrollment(options?: Options<SuccessResponse, string>) {
  return useSupplierLeEnrollmentCommand(deleteSupplierLeEnrollment, options);
}
