import { useQuery } from '@tanstack/react-query';
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseSettingsRow } from '@/schemas/purchases';
import { getPurchaseSettings } from '@/services/purchasing-org/purchases.service';
import { PURCHASE_SETTINGS_KEY } from './keys';

// Fetches the purchasing rules of each site of the purchasing organization; self-gates on the settings permission
export function usePurchaseSettings() {
  const { available } = usePermission(PO_PURCHASES.siteRules.view);
  return useQuery<PurchaseSettingsRow[], AxiosError>({
    queryKey: PURCHASE_SETTINGS_KEY,
    queryFn: getPurchaseSettings,
    enabled: available,
  });
}
