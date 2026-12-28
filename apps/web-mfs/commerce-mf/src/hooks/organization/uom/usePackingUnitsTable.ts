import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { UomTableResponse } from '@/schemas/uom';
import { getPackingUnitsTable } from '@/services/organization/uom.service';
import { PACKING_UNITS_TABLE_KEY } from './keys';

// Fetches the packing units table; self-gates on the view permission
export function usePackingUnitsTable() {
  const { available } = usePermission(ORG_UOM.view);
  return useQuery<UomTableResponse, AxiosError>({
    queryKey: PACKING_UNITS_TABLE_KEY,
    queryFn: getPackingUnitsTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
