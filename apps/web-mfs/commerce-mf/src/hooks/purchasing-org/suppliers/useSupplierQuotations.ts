import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { QuotationsTableResponse } from '@/schemas/quotations';
import { getSupplierQuotationsTable } from '@/services/purchasing-org/suppliers.service';
import { PO_SUPPLIER_QUOTATIONS_TABLE_KEY } from './keys';

// Fetches a supplier's quotations to the purchasing organization; self-gates on the supplier quotations view permission
export function useSupplierQuotationsTable(supplierId: string) {
  const { available } = usePermission(PO_SUPPLIERS.quotations.view);
  return useQuery<QuotationsTableResponse, AxiosError>({
    queryKey: PO_SUPPLIER_QUOTATIONS_TABLE_KEY(supplierId),
    queryFn: () => getSupplierQuotationsTable(supplierId),
    placeholderData: keepPreviousData,
    enabled: available,
  });
}
