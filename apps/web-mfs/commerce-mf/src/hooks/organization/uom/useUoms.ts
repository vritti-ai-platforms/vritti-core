import { useQuery } from '@tanstack/react-query';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { UomData } from '@/schemas/uom';
import { getUoms } from '@/services/organization/uom.service';
import { UOM_LIST_KEY } from './keys';

// Fetches a measure's units by its key, or the packing units when none is named, only for users who may view them
export function useUoms(measure: string | undefined) {
  const { available } = usePermission(ORG_UOM.view);
  return useQuery<UomData[], AxiosError>({
    queryKey: UOM_LIST_KEY(measure),
    queryFn: () => getUoms(measure),
    enabled: available,
  });
}
