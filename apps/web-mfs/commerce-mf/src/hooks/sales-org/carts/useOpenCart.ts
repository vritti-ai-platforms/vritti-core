import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CartCreated, OpenCartFormData } from '@/schemas/carts';
import { openCart } from '@/services/sales-org/carts.service';

export function useOpenCart(
  options?: Omit<UseMutationOptions<CartCreated, AxiosError, OpenCartFormData>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<CartCreated, AxiosError, OpenCartFormData>({
    ...options,
    mutationFn: openCart,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.carts]);
      options?.onSuccess?.(...args);
    },
  });
}
