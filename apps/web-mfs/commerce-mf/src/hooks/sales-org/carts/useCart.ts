import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { CartData } from '@/schemas/carts';
import { getCart } from '@/services/sales-org/carts.service';
import { SO_CART_KEY } from './keys';

// Fetches one cart for its detail page, suspending until it arrives
export function useCart(id: string) {
  return useSuspenseQuery<CartData, AxiosError>({
    queryKey: SO_CART_KEY(id),
    queryFn: () => getCart(id),
  });
}
