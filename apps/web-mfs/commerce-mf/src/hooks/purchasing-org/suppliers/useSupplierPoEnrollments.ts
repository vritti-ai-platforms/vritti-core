import { keepPreviousData, type UseQueryOptions, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { Tables } from '@/hooks/shared/invalidation';
import type {
  CreatedSupplierPoEnrollment,
  CreateSupplierPoEnrollmentPayload,
  SetSupplierPoEnrollmentActiveVars,
  SetSupplierPoEnrollmentBlockedVars,
  SupplierPoEnrollment,
  SupplierPoEnrollmentCounts,
  SupplierPoEnrollmentsTableResponse,
  UpdateSupplierPoEnrollmentVars,
} from '@/schemas/supplier-po-enrollments';
import {
  createSupplierPoEnrollment,
  deleteSupplierPoEnrollment,
  getSupplierPoEnrollment,
  getSupplierPoEnrollmentCounts,
  getSupplierPoEnrollmentsTable,
  setSupplierPoEnrollmentActive,
  setSupplierPoEnrollmentBlocked,
  updateSupplierPoEnrollment,
} from '@/services/purchasing-org/suppliers.service';
import { type CommandOptions, useSupplierCommand } from './command';
import { PO_SUPPLIER_COUNTS_KEY, PO_SUPPLIER_KEY, PO_SUPPLIERS_TABLE_KEY } from './keys';

// Fetches the suppliers enrolled in the purchasing organization; self-gates on the view permission
export function useSupplierPoEnrollmentsTable(
  options?: Omit<UseQueryOptions<SupplierPoEnrollmentsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(PO_SUPPLIERS.view);
  return useQuery<SupplierPoEnrollmentsTableResponse, AxiosError>({
    queryKey: PO_SUPPLIERS_TABLE_KEY,
    queryFn: getSupplierPoEnrollmentsTable,
    placeholderData: keepPreviousData,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}

// Fetches a supplier's buying terms in the purchasing organization for its page
export function useSupplierPoEnrollment(supplierId: string) {
  return useSuspenseQuery<SupplierPoEnrollment, AxiosError>({
    queryKey: PO_SUPPLIER_KEY(supplierId),
    queryFn: () => getSupplierPoEnrollment(supplierId),
  });
}

// Fetches how many items, prices, sourcing rules and quotations a supplier has in the purchasing organization, one per
// tab; under the supplier's key, so whatever refreshes the supplier refreshes them
export function useSupplierPoEnrollmentCounts(supplierId: string) {
  return useQuery<SupplierPoEnrollmentCounts, AxiosError>({
    queryKey: PO_SUPPLIER_COUNTS_KEY(supplierId),
    queryFn: () => getSupplierPoEnrollmentCounts(supplierId),
  });
}

// Enrolls a supplier of the organization to the purchasing organization with its buying terms
export function useCreateSupplierPoEnrollment(
  options?: CommandOptions<CreateResponse<CreatedSupplierPoEnrollment>, CreateSupplierPoEnrollmentPayload>,
) {
  return useSupplierCommand(createSupplierPoEnrollment, [Tables.supplierPoEnrollments], options);
}

// Replaces a supplier's buying terms
export function useUpdateSupplierPoEnrollment(
  options?: CommandOptions<SuccessResponse, UpdateSupplierPoEnrollmentVars>,
) {
  return useSupplierCommand(updateSupplierPoEnrollment, [Tables.supplierPoEnrollments], options);
}

// Activates or deactivates a supplier in the purchasing organization
export function useSetSupplierPoEnrollmentActive(
  options?: CommandOptions<SuccessResponse, SetSupplierPoEnrollmentActiveVars>,
) {
  return useSupplierCommand(setSupplierPoEnrollmentActive, [Tables.supplierPoEnrollments], options);
}

// Blocks or unblocks buying from a supplier in the purchasing organization
export function useSetSupplierPoEnrollmentBlocked(
  options?: CommandOptions<SuccessResponse, SetSupplierPoEnrollmentBlockedVars>,
) {
  return useSupplierCommand(setSupplierPoEnrollmentBlocked, [Tables.supplierPoEnrollments], options);
}

// Removes a supplier from the purchasing organization, with its site overrides
export function useDeleteSupplierPoEnrollment(options?: CommandOptions<SuccessResponse, string>) {
  return useSupplierCommand(
    deleteSupplierPoEnrollment,
    [Tables.supplierPoEnrollments, Tables.supplierEnrollments],
    options,
  );
}
