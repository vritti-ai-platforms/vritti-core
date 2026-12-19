import { useQuery } from '@tanstack/react-query';
import { ORG_CUSTOMER_BILLING } from '@vritti/commerce-permissions/customer-billing';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { IntercompanyBalance } from '@/schemas/customer-billing';
import { getIntercompanyBalances } from '@/services/organization/customer-billing.service';
import { INTERCOMPANY_BALANCES_KEY } from './keys';

// Fetches what each legal entity is owed by each other one; self-gates on the view permission
export function useIntercompanyBalances() {
  const { available } = usePermission(ORG_CUSTOMER_BILLING.view);
  return useQuery<IntercompanyBalance[], AxiosError>({
    queryKey: INTERCOMPANY_BALANCES_KEY,
    queryFn: getIntercompanyBalances,
    enabled: available,
  });
}
