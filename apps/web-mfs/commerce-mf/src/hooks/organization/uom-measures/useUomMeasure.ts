import { useQuery } from '@tanstack/react-query';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { UomMeasureData } from '@/schemas/uom-measures';
import { getUomMeasure } from '@/services/organization/uom-measures.service';
import { UOM_MEASURE_KEY } from './keys';

// Fetches the selected measure by its key, only for users who may view measures
export function useUomMeasure(key: string | null) {
  const { available } = usePermission(ORG_UOM.measures.view);
  return useQuery<UomMeasureData, AxiosError>({
    queryKey: UOM_MEASURE_KEY(key),
    queryFn: () => getUomMeasure(key as string),
    enabled: available && !!key,
  });
}
