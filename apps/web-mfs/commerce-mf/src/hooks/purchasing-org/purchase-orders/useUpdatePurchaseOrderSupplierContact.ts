import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdatePurchaseOrderSupplierContactPayload } from '@/schemas/purchase-orders';
import { updatePurchaseOrderSupplierContact } from '@/services/purchasing-org/purchase-orders.service';

// Changes whom and where a draft purchase order goes to
export function useUpdatePurchaseOrderSupplierContact(
  options?: Omit<
    UseMutationOptions<SuccessResponse, AxiosError, UpdatePurchaseOrderSupplierContactPayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdatePurchaseOrderSupplierContactPayload>({
    ...options,
    mutationFn: updatePurchaseOrderSupplierContact,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseOrders]);
      options?.onSuccess?.(...args);
    },
  });
}
