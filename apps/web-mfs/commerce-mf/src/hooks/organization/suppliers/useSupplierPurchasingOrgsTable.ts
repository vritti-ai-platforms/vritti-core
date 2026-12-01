import { type UseQueryOptions, useQuery } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { SupplierPurchasingOrgsTableResponse } from '@/schemas/supplier-purchasing-orgs';
import { getSupplierPurchasingOrgsTable } from '@/services/organization/suppliers.service';
import { ORG_SUPPLIER_KEY, ORG_SUPPLIER_PURCHASING_ORGS_TABLE_KEY } from './keys';

const SUPPLIER_ID_INDEX = ORG_SUPPLIER_KEY('').length - 1;

// Fetches the purchasing orgs a supplier is extended to; keeps the rows on screen while filters change, never another
// supplier's, and self-gates on the supplier view permission
export function useSupplierPurchasingOrgsTable(
  supplierId: string,
  options?: Omit<UseQueryOptions<SupplierPurchasingOrgsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(ORG_SUPPLIERS.view);
  return useQuery<SupplierPurchasingOrgsTableResponse, AxiosError>({
    queryKey: ORG_SUPPLIER_PURCHASING_ORGS_TABLE_KEY(supplierId),
    queryFn: () => getSupplierPurchasingOrgsTable(supplierId),
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[SUPPLIER_ID_INDEX] === supplierId ? previous : undefined,
    ...options,
    enabled: !!supplierId && available && (options?.enabled ?? true),
  });
}
