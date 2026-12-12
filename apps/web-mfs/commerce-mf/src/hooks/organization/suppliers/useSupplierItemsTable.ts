import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { SupplierItemsTableResponse } from '@/schemas/suppliers';
import { getSupplierItemsTable } from '@/services/organization/suppliers.service';
import { ORG_SUPPLIER_ITEMS_TABLE_KEY } from './keys';

// Fetches a supplier's items; keeps the rows on screen while filters change, never another supplier's, and self-gates
// on the items view permission
export function useSupplierItemsTable(
  supplierId: string,
  options?: Omit<UseQueryOptions<SupplierItemsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(ORG_SUPPLIERS.items.view);
  return useQuery<SupplierItemsTableResponse, AxiosError>({
    queryKey: ORG_SUPPLIER_ITEMS_TABLE_KEY(supplierId),
    queryFn: () => getSupplierItemsTable(supplierId),
    ...options,
    enabled: !!supplierId && available && (options?.enabled ?? true),
  });
}
