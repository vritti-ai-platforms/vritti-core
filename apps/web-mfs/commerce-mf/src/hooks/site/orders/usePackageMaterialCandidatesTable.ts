import { useQuery } from '@tanstack/react-query';
import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PackageMaterialCandidatesTableResponse } from '@/schemas/orders';
import { getPackageMaterialCandidatesTable } from '@/services/site/orders.service';
import { ORDER_PACKAGE_MATERIAL_CANDIDATES_TABLE_KEY } from './keys';

// Fetches one page of the packaging items a package can take, with each one's free stock at the site and how much of it
// the package already holds; the previous page stays up while the same package's next one loads
export function usePackageMaterialCandidatesTable(orderId: string, packageId: string) {
  const { available } = usePermission(SITE_ORDERS.packages.view);
  const queryKey = ORDER_PACKAGE_MATERIAL_CANDIDATES_TABLE_KEY(orderId, packageId);
  return useQuery<PackageMaterialCandidatesTableResponse, AxiosError>({
    queryKey,
    queryFn: () => getPackageMaterialCandidatesTable(orderId, packageId),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey.join() === queryKey.join() ? previous : undefined,
    enabled: available,
  });
}
