import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ORG_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { EWayBillThresholdsTableResponse } from '@/schemas/e-way-bill-thresholds';
import { getEWayBillThresholdsTable } from '@/services/organization/e-way-bill-thresholds.service';
import { E_WAY_BILL_THRESHOLDS_TABLE_KEY } from './keys';

// Fetches the states with their own e-way bill threshold; self-gates on the settings view permission
export function useEWayBillThresholdsTable() {
  const { available } = usePermission(ORG_STOCK_TRANSFERS.settings.view);
  return useQuery<EWayBillThresholdsTableResponse, AxiosError>({
    queryKey: E_WAY_BILL_THRESHOLDS_TABLE_KEY,
    queryFn: getEWayBillThresholdsTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
