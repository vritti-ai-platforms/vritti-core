import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SetEInvoiceData } from '@/schemas/customer-billing';
import { setCustomerBillingEInvoice } from '@/services/legal-entity/customer-billing.service';

type Variables = SetEInvoiceData & { id: string };

// Records the tax authority's e-invoice reference on an invoice or credit note
export function useSetCustomerBillingEInvoice(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, Variables>({
    ...options,
    mutationFn: setCustomerBillingEInvoice,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.customerBilling]);
      options?.onSuccess?.(...args);
    },
  });
}
