import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { LE_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { LeSalesInvoiceView, SalesInvoicesTableResponse } from '@/schemas/sales-invoices';
import { getLeSalesInvoicesTable } from '@/services/legal-entity/sales-invoices.service';
import { LE_SALES_INVOICES_VIEW_TABLE_KEY } from './keys';

// Fetches one view of the legal entity's sales invoices; self-gates on the view permission
export function useLeSalesInvoicesTable(view: LeSalesInvoiceView) {
  const { available } = usePermission(LE_SALES_INVOICES.view);
  return useQuery<SalesInvoicesTableResponse, AxiosError>({
    queryKey: LE_SALES_INVOICES_VIEW_TABLE_KEY(view),
    queryFn: () => getLeSalesInvoicesTable(view),
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
