import { useQuery } from '@tanstack/react-query';
import { ORG_OFFERINGS } from '@vritti/commerce-permissions/offerings';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { OfferingPropertyData } from '@/schemas/offerings';
import { getOfferingProperties } from '@/services/organization/offerings.service';
import { OFFERINGS_KEY } from './keys';
import type { Options } from './options';

// Fetches every property an offering has with the values it holds; self-gates on the view permission
export function useOfferingProperties(offeringId: string, options?: Options<OfferingPropertyData[]>) {
  const { available } = usePermission(ORG_OFFERINGS.properties.view);
  return useQuery<OfferingPropertyData[], AxiosError>({
    queryKey: [...OFFERINGS_KEY, offeringId, 'properties'],
    queryFn: () => getOfferingProperties(offeringId),
    ...options,
    enabled: available && !!offeringId && (options?.enabled ?? true),
  });
}
