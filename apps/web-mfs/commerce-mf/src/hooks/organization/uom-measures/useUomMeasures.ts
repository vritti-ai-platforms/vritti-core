import { useQuery } from '@tanstack/react-query';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { UomMeasureData } from '@/schemas/uom-measures';
import { getUomMeasures } from '@/services/organization/uom-measures.service';
import { UOM_MEASURES_KEY } from './keys';

// Fetches the standard list's measures and the organization's own, only for users who may view them
export function useUomMeasures() {
  const { available } = usePermission(ORG_UOM.dim.view);
  return useQuery<UomMeasureData[], AxiosError>({
    queryKey: UOM_MEASURES_KEY,
    queryFn: getUomMeasures,
    enabled: available,
  });
}
