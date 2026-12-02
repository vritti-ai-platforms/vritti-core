import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { OrgSupplierLeEnrollmentsTableResponse } from '@/schemas/supplier-le-enrollments';
import { getSupplierLeEnrollmentsTable } from '@/services/organization/suppliers.service';
import { ORG_SUPPLIER_KEY, ORG_SUPPLIER_LE_ENROLLMENTS_TABLE_KEY } from './keys';

const SUPPLIER_ID_INDEX = ORG_SUPPLIER_KEY('').length - 1;

// Fetches the legal entities a supplier is enrolled in; keeps the rows on screen while filters change, never another
// supplier's, and self-gates on the supplier view permission
export function useSupplierLeEnrollmentsTable(
  supplierId: string,
  options?: Omit<UseQueryOptions<OrgSupplierLeEnrollmentsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(ORG_SUPPLIERS.view);
  return useQuery<OrgSupplierLeEnrollmentsTableResponse, AxiosError>({
    queryKey: ORG_SUPPLIER_LE_ENROLLMENTS_TABLE_KEY(supplierId),
    queryFn: () => getSupplierLeEnrollmentsTable(supplierId),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[SUPPLIER_ID_INDEX] === supplierId ? previous : undefined,
    ...options,
    enabled: !!supplierId && available && (options?.enabled ?? true),
  });
}
