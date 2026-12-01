import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { PurchaseSupplierSummary } from '@/schemas/purchases';
import { getPurchaseSuppliers } from '@/services/purchasing-org/purchases.service';
import { PURCHASE_SUPPLIERS_KEY } from './keys';

// Fetches each supplier a purchase's items are allocated to with how far it got and its POs; self-gates on the view
// permission
export function usePurchaseSuppliers(id: string) {
  const { available } = usePermission(PO_PURCHASES.view);
  return useQuery<PurchaseSupplierSummary[], AxiosError>({
    queryKey: PURCHASE_SUPPLIERS_KEY(id),
    queryFn: () => getPurchaseSuppliers(id),
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
