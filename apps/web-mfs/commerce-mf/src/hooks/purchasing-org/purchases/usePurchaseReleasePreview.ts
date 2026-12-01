import { useQuery } from '@tanstack/react-query';
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseReleasePreview } from '@/schemas/purchases';
import { getPurchaseReleasePreview } from '@/services/purchasing-org/purchases.service';
import { PURCHASE_RELEASE_PREVIEW_KEY } from './keys';

// Previews releasing a purchase's items: the draft POs it joins or makes, the rates it needs and what keeps items back;
// self-gates on the edit permission releasing needs
export function usePurchaseReleasePreview(id: string, itemIds: string[]) {
  const { available } = usePermission(PO_PURCHASES.edit);
  return useQuery<PurchaseReleasePreview, AxiosError>({
    queryKey: PURCHASE_RELEASE_PREVIEW_KEY(id, itemIds),
    queryFn: () => getPurchaseReleasePreview({ id, itemIds }),
    enabled: itemIds.length > 0 && available,
  });
}
