import { useQuery } from '@tanstack/react-query';
import { ORG_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { EWayBillThresholdDefault } from '@/schemas/e-way-bill-thresholds';
import { getEWayBillThresholdDefault } from '@/services/organization/e-way-bill-thresholds.service';
import { E_WAY_BILL_THRESHOLD_DEFAULT_KEY } from './keys';

// Fetches the threshold that applies in a state without its own; self-gates on the settings view permission
export function useEWayBillThresholdDefault() {
  const { available } = usePermission(ORG_STOCK_TRANSFERS.settings.view);
  return useQuery<EWayBillThresholdDefault, AxiosError>({
    queryKey: E_WAY_BILL_THRESHOLD_DEFAULT_KEY,
    queryFn: getEWayBillThresholdDefault,
    enabled: available,
  });
}
