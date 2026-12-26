import { useQuery } from '@tanstack/react-query';
import { SO_CUSTOMERS } from '@vritti/commerce-permissions/customers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { CustomersTableResponse } from '@/schemas/customers';
import { getCustomersTable } from '@/services/sales-org/customers.service';
import { SO_CUSTOMERS_TABLE_KEY } from './keys';

// Fetches the sales organization's customers table; self-gates on the view permission
export function useCustomersTable() {
  const { available } = usePermission(SO_CUSTOMERS.view);
  return useQuery<CustomersTableResponse, AxiosError>({
    queryKey: SO_CUSTOMERS_TABLE_KEY,
    queryFn: getCustomersTable,
    enabled: available,
  });
}
