import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { SITE_CUSTOMER_BILLING } from '@vritti/commerce-permissions/customer-billing';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { CustomerBillingTableResponse, CustomerBillingView } from '@/schemas/customer-billing';
import { getCustomerBillingTable } from '@/services/site/customer-billing.service';
import { CUSTOMER_BILLING_VIEW_TABLE_KEY } from './keys';

// Fetches the invoices the site issued or received; self-gates on the view permission
export function useCustomerBillingTable(view: CustomerBillingView) {
  const { available } = usePermission(SITE_CUSTOMER_BILLING.view);
  return useQuery<CustomerBillingTableResponse, AxiosError>({
    queryKey: CUSTOMER_BILLING_VIEW_TABLE_KEY(view),
    queryFn: () => getCustomerBillingTable(view),
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
