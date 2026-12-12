import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OrderPickList, VerifyOrderPickPayload } from '@/schemas/orders';
import { verifyOrderPick } from '@/services/site/orders.service';

type Variables = { id: string } & VerifyOrderPickPayload;

export function useVerifyOrderPick(
  options?: Omit<UseMutationOptions<OrderPickList, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OrderPickList, AxiosError, Variables>({
    ...options,
    mutationFn: verifyOrderPick,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.orderPackageItems, Tables.orderItemQuantAllocations]);
      options?.onSuccess?.(...args);
    },
  });
}
