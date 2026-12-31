import { useQuery } from '@tanstack/react-query';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { UomMeasureData } from '@/schemas/uom-measures';
import { getUomMeasures } from '@/services/organization/uom-measures.service';
import { UOM_MEASURES_LIST_KEY } from './keys';

// Fetches the standard list's measures and the organization's own, narrowed by a search, only for users who may view them
export function useUomMeasures(search?: string) {
  const { available } = usePermission(ORG_UOM.measures.view);
  return useQuery<UomMeasureData[], AxiosError>({
    queryKey: [...UOM_MEASURES_LIST_KEY, search ?? ''],
    queryFn: () => getUomMeasures(search),
    enabled: available,
  });
}
