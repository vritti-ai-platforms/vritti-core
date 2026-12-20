import { useQuery } from '@tanstack/react-query';
import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PackageMaterialCandidatesTableResponse } from '@/schemas/outbound-deliveries';
import { getPackageMaterialCandidatesTable } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_PACKAGE_MATERIAL_CANDIDATES_TABLE_KEY } from './keys';

// Fetches one page of the packaging items a package can take, with each one's free stock at the site and how much of it
// the package already holds; the previous page stays up while the same package's next one loads
export function usePackageMaterialCandidatesTable(deliveryId: string, packageId: string) {
  const { available } = usePermission(SITE_OUTBOUND_DELIVERIES.packages.view);
  const queryKey = OUTBOUND_DELIVERY_PACKAGE_MATERIAL_CANDIDATES_TABLE_KEY(deliveryId, packageId);
  return useQuery<PackageMaterialCandidatesTableResponse, AxiosError>({
    queryKey,
    queryFn: () => getPackageMaterialCandidatesTable(deliveryId, packageId),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey.join() === queryKey.join() ? previous : undefined,
    enabled: available,
  });
}
