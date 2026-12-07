import { keepPreviousData, type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { ORG_PACKAGING_TYPES } from '@vritti/commerce-permissions/packaging-types';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PackagingTypesTableResponse } from '@/schemas/packaging-types';
import { getPackagingTypesTable } from '@/services/organization/packaging-types.service';
import { PACKAGING_TYPES_TABLE_KEY } from './keys';

// Fetches the packaging types list; self-gates on the view permission
export function usePackagingTypesTable(
  options?: Omit<UseQueryOptions<PackagingTypesTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(ORG_PACKAGING_TYPES.view);
  return useQuery<PackagingTypesTableResponse, AxiosError>({
    queryKey: PACKAGING_TYPES_TABLE_KEY,
    queryFn: getPackagingTypesTable,
    placeholderData: keepPreviousData,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}
