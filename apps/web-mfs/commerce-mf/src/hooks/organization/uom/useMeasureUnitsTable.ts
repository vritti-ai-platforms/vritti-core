import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { UomTableResponse } from '@/schemas/uom';
import { getMeasureUnitsTable } from '@/services/organization/uom.service';
import { MEASURE_UNITS_TABLE_KEY } from './keys';

// Fetches the units table of a measure by its key; self-gates on the view permission
export function useMeasureUnitsTable(measure: string) {
  const { available } = usePermission(ORG_UOM.view);
  return useQuery<UomTableResponse, AxiosError>({
    queryKey: MEASURE_UNITS_TABLE_KEY(measure),
    queryFn: () => getMeasureUnitsTable(measure),
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
