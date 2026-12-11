import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { AxiosError } from 'axios';
import type { SupplierSourcingRulesTableResponse } from '@/schemas/sourcing-rules';
import { getSupplierSourcingRulesTable } from '@/services/purchasing-org/suppliers.service';
import { PO_SUPPLIER_SOURCING_RULES_TABLE_KEY } from './keys';

// Fetches the sourcing rules naming the supplier at the table's site; self-gated on the view permission
export function useSupplierSourcingRulesTable(supplierId: string) {
  const { available } = usePermission(PO_SUPPLIERS.sourcingRules.view);
  return useQuery<SupplierSourcingRulesTableResponse, AxiosError>({
    queryKey: PO_SUPPLIER_SOURCING_RULES_TABLE_KEY(supplierId),
    queryFn: () => getSupplierSourcingRulesTable(supplierId),
    placeholderData: keepPreviousData,
    enabled: !!supplierId && available,
  });
}
