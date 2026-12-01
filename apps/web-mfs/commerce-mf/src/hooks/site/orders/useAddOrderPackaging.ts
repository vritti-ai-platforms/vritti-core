import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { OrderPickList } from '@/schemas/orders';
import { addOrderPackaging } from '@/services/site/orders.service';
import { ORDER_PICK_LIST_KEY } from './keys';

type Variables = { id: string; inventoryItemId: string; quantity: number };

export function useAddOrderPackaging(
  options?: Omit<UseMutationOptions<OrderPickList, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OrderPickList, AxiosError, Variables>({
    ...options,
    mutationFn: addOrderPackaging,
    onSuccess: (...args) => {
      const [, variables] = args;
      queryClient.invalidateQueries({ queryKey: ORDER_PICK_LIST_KEY(variables.id) });
      options?.onSuccess?.(...args);
    },
  });
}
