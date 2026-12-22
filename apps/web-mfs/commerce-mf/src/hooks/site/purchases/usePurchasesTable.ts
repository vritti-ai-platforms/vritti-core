import { keepPreviousData, type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { SITE_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseOwnership, PurchasesTableResponse } from '@/schemas/purchases';
import { getPurchasesTable } from '@/services/site/purchases.service';
import { PURCHASES_OWNERSHIP_TABLE_KEY } from './keys';

// Fetches the purchases the site raised, or those whose items are for it; self-gates on the ownership permission
export function usePurchasesTable(
  ownership: PurchaseOwnership | undefined,
  options?: Omit<UseQueryOptions<PurchasesTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(SITE_PURCHASES.view);
  return useQuery<PurchasesTableResponse, AxiosError>({
    queryKey: PURCHASES_OWNERSHIP_TABLE_KEY(ownership),
    queryFn: () => getPurchasesTable(ownership),
    placeholderData: keepPreviousData,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}
