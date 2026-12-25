import { keepPreviousData, type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { ORG_PROPERTIES } from '@vritti/commerce-permissions/properties';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PropertiesTableResponse } from '@/schemas/properties';
import { getPropertiesTable } from '@/services/organization/properties.service';
import { PROPERTIES_TABLE_KEY } from './keys';

// Fetches the properties table; self-gates on the view permission
export function usePropertiesTable(
  options?: Omit<UseQueryOptions<PropertiesTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(ORG_PROPERTIES.view);
  return useQuery<PropertiesTableResponse, AxiosError>({
    queryKey: PROPERTIES_TABLE_KEY,
    queryFn: getPropertiesTable,
    placeholderData: keepPreviousData,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}
