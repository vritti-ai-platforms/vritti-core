import { keepPreviousData, type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { SITE_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchasesTableResponse, SitePurchaseView } from '@/schemas/purchases';
import { getPurchasesTable } from '@/services/site/purchases.service';
import { PURCHASES_VIEW_TABLE_KEY } from './keys';

// Fetches the purchases the site raised, or those whose items are for it; self-gates on the view permission
export function usePurchasesTable(
  view: SitePurchaseView,
  options?: Omit<UseQueryOptions<PurchasesTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(SITE_PURCHASES.view);
  return useQuery<PurchasesTableResponse, AxiosError>({
    queryKey: PURCHASES_VIEW_TABLE_KEY(view),
    queryFn: () => getPurchasesTable(view),
    placeholderData: keepPreviousData,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}
