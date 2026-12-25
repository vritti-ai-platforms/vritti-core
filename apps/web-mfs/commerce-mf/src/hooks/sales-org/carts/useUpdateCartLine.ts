import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CartLineRef, CartLinesData } from '@/schemas/carts';
import { updateCartLine } from '@/services/sales-org/carts.service';

export function useUpdateCartLine(
  options?: Omit<UseMutationOptions<CartLinesData, AxiosError, CartLineRef & { quantity: number }>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CartLinesData, AxiosError, CartLineRef & { quantity: number }>({
    ...options,
    mutationFn: updateCartLine,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.cartItems]);
      options?.onSuccess?.(...args);
    },
  });
}
