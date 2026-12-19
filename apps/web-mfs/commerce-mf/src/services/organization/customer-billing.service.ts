import axios from '@vritti/quantum-ui/axios';
import type { IntercompanyBalance } from '@/schemas/customer-billing';

// Fetches what each legal entity is owed by each other one, per currency
export function getIntercompanyBalances(): Promise<IntercompanyBalance[]> {
  return axios
    .get<IntercompanyBalance[]>('commerce-api/org/customer-billing/intercompany-balances')
    .then((r) => r.data);
}
