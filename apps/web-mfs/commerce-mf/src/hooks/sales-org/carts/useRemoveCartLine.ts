import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CartLineRef, CartLinesData } from '@/schemas/carts';
import { removeCartLine } from '@/services/sales-org/carts.service';

export function useRemoveCartLine(
  options?: Omit<UseMutationOptions<CartLinesData, AxiosError, CartLineRef>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CartLinesData, AxiosError, CartLineRef>({
    ...options,
    mutationFn: removeCartLine,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.cartItems]);
      options?.onSuccess?.(...args);
    },
  });
}
