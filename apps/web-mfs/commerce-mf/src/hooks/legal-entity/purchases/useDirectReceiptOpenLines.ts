import { useQuery } from '@tanstack/react-query';
import { LE_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { DirectReceiptOpenLine, DirectReceiptOpenLinesQuery } from '@/schemas/direct-receipts';
import { getDirectReceiptOpenLines } from '@/services/legal-entity/purchases.service';
import { DIRECT_RECEIPT_OPEN_LINES_KEY } from './keys';

// Fetches the supplier's released allocations at the site a direct receipt may still receive; self-gates on the view
// permission
export function useDirectReceiptOpenLines({ supplierId, siteId }: DirectReceiptOpenLinesQuery) {
  const { available } = usePermission(LE_PURCHASES.view);
  const params = { supplierId: supplierId ?? '', siteId };
  return useQuery<DirectReceiptOpenLine[], AxiosError>({
    queryKey: DIRECT_RECEIPT_OPEN_LINES_KEY(params),
    queryFn: () => getDirectReceiptOpenLines(params),
    enabled: !!supplierId && !!siteId && available,
  });
}
