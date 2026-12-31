import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { SupplierPoEnrollmentsTableResponse } from '@/schemas/supplier-po-enrollments';
import { getSupplierPoEnrollmentsTable } from '@/services/organization/suppliers.service';
import { ORG_SUPPLIER_PO_ENROLLMENTS_TABLE_KEY } from './keys';

// Fetches the purchasing orgs a supplier is enrolled in; keeps the rows on screen while filters change, never another
// supplier's, and self-gates on the supplier view permission
export function useSupplierPoEnrollmentsTable(
  supplierId: string,
  options?: Omit<UseQueryOptions<SupplierPoEnrollmentsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(ORG_SUPPLIERS.purchasingOrgs.view);
  return useQuery<SupplierPoEnrollmentsTableResponse, AxiosError>({
    queryKey: ORG_SUPPLIER_PO_ENROLLMENTS_TABLE_KEY(supplierId),
    queryFn: () => getSupplierPoEnrollmentsTable(supplierId),
    ...options,
    enabled: !!supplierId && available && (options?.enabled ?? true),
  });
}
