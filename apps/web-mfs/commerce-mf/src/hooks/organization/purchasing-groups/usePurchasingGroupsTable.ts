import { keepPreviousData, type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { ORG_PURCHASING_GROUPS } from '@vritti/commerce-permissions/purchasing-groups';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchasingGroupsTableResponse } from '@/schemas/purchasing-groups';
import { getPurchasingGroupsTable } from '@/services/organization/purchasing-groups.service';
import { PURCHASING_GROUPS_TABLE_KEY } from './keys';

// Fetches the purchasing groups table; self-gates on the view permission
export function usePurchasingGroupsTable(
  options?: Omit<UseQueryOptions<PurchasingGroupsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(ORG_PURCHASING_GROUPS.view);
  return useQuery<PurchasingGroupsTableResponse, AxiosError>({
    queryKey: PURCHASING_GROUPS_TABLE_KEY,
    queryFn: getPurchasingGroupsTable,
    placeholderData: keepPreviousData,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}
