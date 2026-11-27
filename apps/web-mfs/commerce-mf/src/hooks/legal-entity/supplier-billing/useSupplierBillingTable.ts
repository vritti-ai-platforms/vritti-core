import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { LE_SUPPLIER_BILLING } from '@vritti/commerce-permissions/supplier-billing';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { SupplierBillingTableResponse } from '@/schemas/supplier-billing';
import { getSupplierBillingTable } from '@/services/legal-entity/supplier-billing.service';
import { LE_SUPPLIER_BILLING_TABLE_KEY } from './keys';

// Fetches the invoices of the legal entity's sites; self-gates on the view permission
export function useSupplierBillingTable() {
  const { available } = usePermission(LE_SUPPLIER_BILLING.view);
  return useQuery<SupplierBillingTableResponse, AxiosError>({
    queryKey: LE_SUPPLIER_BILLING_TABLE_KEY,
    queryFn: getSupplierBillingTable,
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
