import { useQuery } from '@tanstack/react-query';
import { SO_CARTS } from '@vritti/commerce-permissions/carts';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { CartLinesTableResponse } from '@/schemas/carts';
import { getCartLinesTable } from '@/services/sales-org/carts.service';
import { SO_CART_LINES_TABLE_KEY } from './keys';

// Fetches a cart's lines table; self-gates on the view permission
export function useCartLinesTable(cartId: string) {
  const { available } = usePermission(SO_CARTS.view);
  return useQuery<CartLinesTableResponse, AxiosError>({
    queryKey: SO_CART_LINES_TABLE_KEY(cartId),
    queryFn: () => getCartLinesTable(cartId),
    enabled: available,
  });
}
