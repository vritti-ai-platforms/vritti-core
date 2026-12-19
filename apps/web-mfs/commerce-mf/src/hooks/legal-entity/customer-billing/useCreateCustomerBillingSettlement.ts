import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { RecordSettlementData } from '@/schemas/customer-billing';
import { createCustomerBillingSettlement } from '@/services/legal-entity/customer-billing.service';

type Variables = RecordSettlementData & { id: string };

// Records a settlement on both companies' books; the invoice and the buyer's copy of it refresh
export function useCreateCustomerBillingSettlement(
  options?: Omit<UseMutationOptions<CreateResponse<{ id: string }>, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<{ id: string }>, AxiosError, Variables>({
    ...options,
    mutationFn: createCustomerBillingSettlement,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.customerBilling, Tables.supplierBilling]);
      options?.onSuccess?.(...args);
    },
  });
}
