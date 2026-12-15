import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { SITE_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { SalesInvoicesTableResponse, SalesInvoiceView } from '@/schemas/sales-invoices';
import { getSalesInvoicesTable } from '@/services/site/sales-invoices.service';
import { SALES_INVOICES_VIEW_TABLE_KEY } from './keys';

// Fetches the invoices the site issued or received; self-gates on the view permission
export function useSalesInvoicesTable(view: SalesInvoiceView) {
  const { available } = usePermission(SITE_SALES_INVOICES.view);
  return useQuery<SalesInvoicesTableResponse, AxiosError>({
    queryKey: SALES_INVOICES_VIEW_TABLE_KEY(view),
    queryFn: () => getSalesInvoicesTable(view),
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
