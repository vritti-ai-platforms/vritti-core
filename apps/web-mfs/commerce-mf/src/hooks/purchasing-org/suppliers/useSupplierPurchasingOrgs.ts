import { keepPreviousData, type UseQueryOptions, useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { Tables } from '@/hooks/shared/invalidation';
import type {
  CreatedSupplierPurchasingOrg,
  CreateSupplierPurchasingOrgPayload,
  SetSupplierPurchasingOrgActiveVars,
  SetSupplierPurchasingOrgBlockedVars,
  SupplierPurchasingOrg,
  SupplierPurchasingOrgsTableResponse,
  UpdateSupplierPurchasingOrgVars,
} from '@/schemas/supplier-purchasing-orgs';
import {
  createSupplierPurchasingOrg,
  deleteSupplierPurchasingOrg,
  getSupplierPurchasingOrg,
  getSupplierPurchasingOrgsTable,
  setSupplierPurchasingOrgActive,
  setSupplierPurchasingOrgBlocked,
  updateSupplierPurchasingOrg,
} from '@/services/purchasing-org/suppliers.service';
import { type CommandOptions, useSupplierCommand } from './command';
import { PO_SUPPLIER_KEY, PO_SUPPLIERS_TABLE_KEY } from './keys';

// Fetches the suppliers extended to the purchasing organization; self-gates on the view permission
export function useSupplierPurchasingOrgsTable(
  options?: Omit<UseQueryOptions<SupplierPurchasingOrgsTableResponse, AxiosError>, 'queryKey' | 'queryFn'>,
) {
  const { available } = usePermission(PO_SUPPLIERS.view);
  return useQuery<SupplierPurchasingOrgsTableResponse, AxiosError>({
    queryKey: PO_SUPPLIERS_TABLE_KEY,
    queryFn: getSupplierPurchasingOrgsTable,
    placeholderData: keepPreviousData,
    ...options,
    enabled: available && (options?.enabled ?? true),
  });
}

// Fetches a supplier's buying terms in the purchasing organization for its page
export function useSupplierPurchasingOrg(supplierId: string) {
  return useSuspenseQuery<SupplierPurchasingOrg, AxiosError>({
    queryKey: PO_SUPPLIER_KEY(supplierId),
    queryFn: () => getSupplierPurchasingOrg(supplierId),
  });
}

// Extends a supplier of the organization to the purchasing organization with its buying terms
export function useCreateSupplierPurchasingOrg(
  options?: CommandOptions<CreateResponse<CreatedSupplierPurchasingOrg>, CreateSupplierPurchasingOrgPayload>,
) {
  return useSupplierCommand(createSupplierPurchasingOrg, [Tables.supplierPurchasingOrgs], options);
}

// Replaces a supplier's buying terms
export function useUpdateSupplierPurchasingOrg(
  options?: CommandOptions<SuccessResponse, UpdateSupplierPurchasingOrgVars>,
) {
  return useSupplierCommand(updateSupplierPurchasingOrg, [Tables.supplierPurchasingOrgs], options);
}

// Activates or deactivates a supplier in the purchasing organization
export function useSetSupplierPurchasingOrgActive(
  options?: CommandOptions<SuccessResponse, SetSupplierPurchasingOrgActiveVars>,
) {
  return useSupplierCommand(setSupplierPurchasingOrgActive, [Tables.supplierPurchasingOrgs], options);
}

// Blocks or unblocks buying from a supplier in the purchasing organization
export function useSetSupplierPurchasingOrgBlocked(
  options?: CommandOptions<SuccessResponse, SetSupplierPurchasingOrgBlockedVars>,
) {
  return useSupplierCommand(setSupplierPurchasingOrgBlocked, [Tables.supplierPurchasingOrgs], options);
}

// Removes a supplier from the purchasing organization, with its site overrides
export function useDeleteSupplierPurchasingOrg(options?: CommandOptions<SuccessResponse, string>) {
  return useSupplierCommand(
    deleteSupplierPurchasingOrg,
    [Tables.supplierPurchasingOrgs, Tables.supplierEnrollments],
    options,
  );
}
