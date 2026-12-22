import { useQuery } from '@tanstack/react-query';
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseReleasePreview } from '@/schemas/purchases';
import { getPurchaseAllocationReleasePreview } from '@/services/purchasing-org/purchases.service';
import { PURCHASE_ALLOCATION_RELEASE_PREVIEW_KEY } from './keys';

// Previews releasing a purchase's allocations: the draft POs they join or make, the rates needed and what keeps any back;
// self-gates on the edit permission releasing needs
export function usePurchaseAllocationReleasePreview(id: string, allocationIds: string[]) {
  const { available } = usePermission(PO_PURCHASES.edit);
  return useQuery<PurchaseReleasePreview, AxiosError>({
    queryKey: PURCHASE_ALLOCATION_RELEASE_PREVIEW_KEY(id, allocationIds),
    queryFn: () => getPurchaseAllocationReleasePreview({ id, allocationIds }),
    enabled: allocationIds.length > 0 && available,
  });
}
