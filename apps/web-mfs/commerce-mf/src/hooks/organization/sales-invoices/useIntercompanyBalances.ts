import { useQuery } from '@tanstack/react-query';
import { ORG_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { IntercompanyBalance } from '@/schemas/sales-invoices';
import { getIntercompanyBalances } from '@/services/organization/sales-invoices.service';
import { INTERCOMPANY_BALANCES_KEY } from './keys';

// Fetches what each legal entity is owed by each other one; self-gates on the view permission
export function useIntercompanyBalances() {
  const { available } = usePermission(ORG_SALES_INVOICES.view);
  return useQuery<IntercompanyBalance[], AxiosError>({
    queryKey: INTERCOMPANY_BALANCES_KEY,
    queryFn: getIntercompanyBalances,
    enabled: available,
  });
}
