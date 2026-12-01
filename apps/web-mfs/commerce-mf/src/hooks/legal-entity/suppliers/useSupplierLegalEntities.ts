import { keepPreviousData, type UseQueryOptions, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { LE_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { SupplierLegalEntitiesTableResponse, SupplierLegalEntity } from '@/schemas/supplier-legal-entities';
import type { SupplierPurchasingOrg } from '@/schemas/supplier-purchasing-orgs';
import {
  getSupplierLegalEntitiesTable,
  getSupplierLegalEntity,
  getSupplierPurchasingOrgTerms,
} from '@/services/legal-entity/suppliers.service';
import { SUPPLIER_KEY, SUPPLIER_PURCHASING_ORGS_KEY, SUPPLIERS_TABLE_KEY } from './keys';

// Fetches the suppliers extended to the legal entity; self-gates on the view permission
export function useSupplierLegalEntitiesTable(
  options?: Omit<UseQueryOptions<SupplierLegalEntitiesTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(LE_SUPPLIERS.view);
  return useQuery<SupplierLegalEntitiesTableResponse, AxiosError>({
    queryKey: SUPPLIERS_TABLE_KEY,
    queryFn: getSupplierLegalEntitiesTable,
    placeholderData: keepPreviousData,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}

// Fetches a supplier's legal-entity data for its page
export function useSupplierLegalEntity(supplierId: string) {
  return useSuspenseQuery<SupplierLegalEntity, AxiosError>({
    queryKey: SUPPLIER_KEY(supplierId),
    queryFn: () => getSupplierLegalEntity(supplierId),
  });
}

// Fetches the supplier's buying terms in each purchasing organization serving the legal entity; self-gates on the view
// permission
export function useSupplierPurchasingOrgTerms(supplierId: string) {
  const { available } = usePermission(LE_SUPPLIERS.view);
  return useQuery<SupplierPurchasingOrg[], AxiosError>({
    queryKey: SUPPLIER_PURCHASING_ORGS_KEY(supplierId),
    queryFn: () => getSupplierPurchasingOrgTerms(supplierId),
    enabled: available,
  });
}
