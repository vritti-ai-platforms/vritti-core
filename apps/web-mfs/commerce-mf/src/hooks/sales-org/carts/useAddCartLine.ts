import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { AddCartLinePayload, CartLinesData } from '@/schemas/carts';
import { addCartLine } from '@/services/sales-org/carts.service';

export function useAddCartLine(
  options?: Omit<UseMutationOptions<CartLinesData, AxiosError, AddCartLinePayload>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CartLinesData, AxiosError, AddCartLinePayload>({
    ...options,
    mutationFn: addCartLine,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.cartItems]);
      options?.onSuccess?.(...args);
    },
  });
}
