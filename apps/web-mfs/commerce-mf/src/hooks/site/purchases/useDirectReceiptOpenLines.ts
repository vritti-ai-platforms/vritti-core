import { useQuery } from '@tanstack/react-query';
import { SITE_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { DirectReceiptOpenLine, DirectReceiptOpenLinesQuery } from '@/schemas/direct-receipts';
import { getDirectReceiptOpenLines } from '@/services/site/purchases.service';
import { DIRECT_RECEIPT_OPEN_LINES_KEY } from './keys';

// Fetches the supplier's released allocations a direct receipt may still receive, on purchases of the purchasing org;
// self-gates on the view permission
export function useDirectReceiptOpenLines({ supplierId, purchasingOrganizationId }: DirectReceiptOpenLinesQuery) {
  const { available } = usePermission(SITE_PURCHASES.view);
  const params = { supplierId: supplierId ?? '', purchasingOrganizationId: purchasingOrganizationId ?? '' };
  return useQuery<DirectReceiptOpenLine[], AxiosError>({
    queryKey: DIRECT_RECEIPT_OPEN_LINES_KEY(params),
    queryFn: () => getDirectReceiptOpenLines(params),
    enabled: !!supplierId && !!purchasingOrganizationId && available,
  });
}
