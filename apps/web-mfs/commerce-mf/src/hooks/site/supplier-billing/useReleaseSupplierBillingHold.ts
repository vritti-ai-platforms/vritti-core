import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { ReleaseSupplierBillingHoldVars } from '@/schemas/supplier-billing';
import { releaseSupplierBillingHold } from '@/services/site/supplier-billing.service';

// Releases an open hold on an invoice through its supplier and refreshes the site's invoices and purchase orders
export function useReleaseSupplierBillingHold(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, ReleaseSupplierBillingHoldVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, ReleaseSupplierBillingHoldVars>({
    ...options,
    mutationFn: releaseSupplierBillingHold,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.supplierBillingHolds, Tables.supplierBilling]);
      options?.onSuccess?.(...args);
    },
  });
}
