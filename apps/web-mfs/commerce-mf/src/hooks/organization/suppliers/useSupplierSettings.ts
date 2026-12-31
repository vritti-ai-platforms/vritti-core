import { type UseMutationOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { PurchasingOrgSupplierSettingsRow, UpdatePurchasingOrgSupplierSettingsVars } from '@/schemas/suppliers';
import { getSupplierSettings, updateSupplierSettings } from '@/services/organization/suppliers.service';
import { ORG_SUPPLIER_SETTINGS_KEY } from './keys';

// Fetches what the organization lets each of its purchasing orgs do with its supplier records; self-gates on the
// settings view permission
export function useSupplierSettings() {
  const { available } = usePermission(ORG_SUPPLIERS.purchasingOrgRules.view);
  return useQuery<PurchasingOrgSupplierSettingsRow[], AxiosError>({
    queryKey: ORG_SUPPLIER_SETTINGS_KEY,
    queryFn: getSupplierSettings,
    enabled: available,
  });
}

// Sets what the organization lets one of its purchasing orgs do with its supplier records
export function useUpdateSupplierSettings(
  options?: Omit<
    UseMutationOptions<SuccessResponse, AxiosError, UpdatePurchasingOrgSupplierSettingsVars>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdatePurchasingOrgSupplierSettingsVars>({
    ...options,
    mutationFn: updateSupplierSettings,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchasingOrgSupplierSettings]);
      options?.onSuccess?.(...args);
    },
  });
}
