import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreateDirectReceiptPayload, CreatedDirectReceipt } from '@/schemas/direct-receipts';
import { createDirectReceipt } from '@/services/legal-entity/purchases.service';

// Drafts a direct receipt and refreshes the purchases, the PO and delivery behind it and its goods receipt
export function useCreateDirectReceipt(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedDirectReceipt>, AxiosError, CreateDirectReceiptPayload>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();
  return useMutation<CreateResponse<CreatedDirectReceipt>, AxiosError, CreateDirectReceiptPayload>({
    ...options,
    mutationFn: createDirectReceipt,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.purchases,
        Tables.purchaseItemAllocations,
        Tables.purchaseOrders,
        Tables.purchaseOrderItems,
        Tables.inboundDeliveries,
        Tables.inboundDeliveryLines,
        Tables.goodsReceipts,
        Tables.goodsReceiptItems,
        Tables.goodsReceiptLines,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
