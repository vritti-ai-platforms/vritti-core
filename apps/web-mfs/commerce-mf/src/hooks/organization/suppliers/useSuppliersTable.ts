import { keepPreviousData, type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { SuppliersTableResponse } from '@/schemas/suppliers';
import { getSuppliersTable } from '@/services/organization/suppliers.service';
import { ORG_SUPPLIERS_TABLE_KEY } from './keys';

// Fetches the organization's suppliers table; self-gates on the view permission
export function useSuppliersTable(
  options?: Omit<UseQueryOptions<SuppliersTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(ORG_SUPPLIERS.view);
  return useQuery<SuppliersTableResponse, AxiosError>({
    queryKey: ORG_SUPPLIERS_TABLE_KEY,
    queryFn: getSuppliersTable,
    placeholderData: keepPreviousData,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}
