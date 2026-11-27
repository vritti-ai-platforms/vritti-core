import { useQuery } from '@tanstack/react-query';
import { SITE_PURCHASE_ORDERS } from '@vritti/commerce-permissions/purchase-orders';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { SupplierBillingTableResponse } from '@/schemas/supplier-billing';
import { getPurchaseOrderBillingTable } from '@/services/site/supplier-billing.service';
import { SITE_PURCHASE_ORDER_BILLING_TABLE_KEY } from './keys';

// Fetches the invoices on a purchase order; self-gates on the order invoices view permission
export function usePurchaseOrderBillingTable(purchaseOrderId: string) {
  const { available } = usePermission(SITE_PURCHASE_ORDERS.billing.view);
  return useQuery<SupplierBillingTableResponse, AxiosError>({
    queryKey: SITE_PURCHASE_ORDER_BILLING_TABLE_KEY(purchaseOrderId),
    queryFn: () => getPurchaseOrderBillingTable(purchaseOrderId),
    enabled: available,
  });
}
