import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { LE_CUSTOMER_BILLING } from '@vritti/commerce-permissions/customer-billing';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { CustomerBillingTableResponse, LeCustomerBillingView } from '@/schemas/customer-billing';
import { getLeCustomerBillingTable } from '@/services/legal-entity/customer-billing.service';
import { LE_CUSTOMER_BILLING_VIEW_TABLE_KEY } from './keys';

// Fetches one view of the legal entity's customer invoices; self-gates on the view permission
export function useLeCustomerBillingTable(view: LeCustomerBillingView) {
  const { available } = usePermission(LE_CUSTOMER_BILLING.view);
  return useQuery<CustomerBillingTableResponse, AxiosError>({
    queryKey: LE_CUSTOMER_BILLING_VIEW_TABLE_KEY(view),
    queryFn: () => getLeCustomerBillingTable(view),
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
