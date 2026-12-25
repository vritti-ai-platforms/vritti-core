import { useQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { CartCounts } from '@/schemas/carts';
import { getCartCounts } from '@/services/sales-org/carts.service';
import { SO_CART_COUNTS_KEY } from './keys';

// Fetches how many lines a cart has, for its Items tab
export function useCartCounts(id: string) {
  return useQuery<CartCounts, AxiosError>({
    queryKey: SO_CART_COUNTS_KEY(id),
    queryFn: () => getCartCounts(id),
  });
}
