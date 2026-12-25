import { useSuspenseQuery } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import type { CartLinesData } from '@/schemas/carts';
import { getCartLines } from '@/services/sales-org/carts.service';
import { SO_CART_LINES_KEY } from './keys';

// Fetches a cart's lines and subtotal for its detail page, suspending until they arrive
export function useCartLines(id: string) {
  return useSuspenseQuery<CartLinesData, AxiosError>({
    queryKey: SO_CART_LINES_KEY(id),
    queryFn: () => getCartLines(id),
  });
}
