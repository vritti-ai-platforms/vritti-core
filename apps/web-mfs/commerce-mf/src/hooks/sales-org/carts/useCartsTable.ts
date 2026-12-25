import { useQuery } from '@tanstack/react-query';
import { SO_CARTS } from '@vritti/commerce-permissions/carts';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { CartsTableResponse } from '@/schemas/carts';
import { getCartsTable } from '@/services/sales-org/carts.service';
import { SO_CARTS_TABLE_KEY } from './keys';

// Fetches the sales organization's carts table; self-gates on the view permission
export function useCartsTable() {
  const { available } = usePermission(SO_CARTS.view);
  return useQuery<CartsTableResponse, AxiosError>({
    queryKey: SO_CARTS_TABLE_KEY,
    queryFn: getCartsTable,
    enabled: available,
  });
}
