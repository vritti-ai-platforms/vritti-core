import { keepPreviousData, type UseQueryOptions, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { LE_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { SupplierLeEnrollment, SupplierLeEnrollmentsTableResponse } from '@/schemas/supplier-le-enrollments';
import type { SupplierPoEnrollment } from '@/schemas/supplier-po-enrollments';
import {
  getSupplierLeEnrollment,
  getSupplierLeEnrollmentsTable,
  getSupplierPoEnrollmentTerms,
} from '@/services/legal-entity/suppliers.service';
import { SUPPLIER_KEY, SUPPLIER_PO_ENROLLMENTS_KEY, SUPPLIERS_TABLE_KEY } from './keys';

// Fetches the suppliers enrolled in the legal entity; self-gates on the view permission
export function useSupplierLeEnrollmentsTable(
  options?: Omit<UseQueryOptions<SupplierLeEnrollmentsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(LE_SUPPLIERS.view);
  return useQuery<SupplierLeEnrollmentsTableResponse, AxiosError>({
    queryKey: SUPPLIERS_TABLE_KEY,
    queryFn: getSupplierLeEnrollmentsTable,
    placeholderData: keepPreviousData,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}

// Fetches a supplier's legal-entity data for its page
export function useSupplierLeEnrollment(supplierId: string) {
  return useSuspenseQuery<SupplierLeEnrollment, AxiosError>({
    queryKey: SUPPLIER_KEY(supplierId),
    queryFn: () => getSupplierLeEnrollment(supplierId),
  });
}

// Fetches the supplier's buying terms in each purchasing organization serving the legal entity; self-gates on the view
// permission
export function useSupplierPoEnrollmentTerms(supplierId: string) {
  const { available } = usePermission(LE_SUPPLIERS.view);
  return useQuery<SupplierPoEnrollment[], AxiosError>({
    queryKey: SUPPLIER_PO_ENROLLMENTS_KEY(supplierId),
    queryFn: () => getSupplierPoEnrollmentTerms(supplierId),
    enabled: available,
  });
}
