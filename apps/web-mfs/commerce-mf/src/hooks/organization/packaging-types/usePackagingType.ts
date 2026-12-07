import { useQuery } from '@tanstack/react-query';
import { ORG_PACKAGING_TYPES } from '@vritti/commerce-permissions/packaging-types';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PackagingTypeData } from '@/schemas/packaging-types';
import { getPackagingType } from '@/services/organization/packaging-types.service';
import { PACKAGING_TYPE_KEY } from './keys';

// Fetches the selected packaging type with its items; self-gates on the view permission
export function usePackagingType(id: string | null) {
  const { available } = usePermission(ORG_PACKAGING_TYPES.view);
  return useQuery<PackagingTypeData, AxiosError>({
    queryKey: PACKAGING_TYPE_KEY(id ?? ''),
    queryFn: () => getPackagingType(id ?? ''),
    enabled: available && !!id,
  });
}
