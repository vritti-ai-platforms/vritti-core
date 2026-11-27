import { useQuery } from '@tanstack/react-query';
import { SITE_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { SupplierBillingTableResponse } from '@/schemas/supplier-billing';
import { getSupplierBillingTable } from '@/services/site/supplier-billing.service';
import { SITE_SUPPLIER_BILLING_TABLE_KEY } from './keys';

// Fetches the supplier's invoices at the session site; self-gates on the supplier invoices view permission
export function useSupplierBillingTable(supplierId: string) {
  const { available } = usePermission(SITE_SUPPLIERS.billing.view);
  return useQuery<SupplierBillingTableResponse, AxiosError>({
    queryKey: SITE_SUPPLIER_BILLING_TABLE_KEY(supplierId),
    queryFn: () => getSupplierBillingTable(supplierId),
    enabled: available,
  });
}
