import { useQuery } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { CreateResponse, SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { Tables } from '@/hooks/shared/invalidation';
import type {
  AddSupplierDeliveryCostPayload,
  SupplierDeliveryCostsTableResponse,
  UpdateSupplierDeliveryCostVars,
} from '@/schemas/delivery-costs';
import {
  addSupplierDeliveryCost,
  deleteSupplierDeliveryCost,
  getSupplierDeliveryCostsTable,
  updateSupplierDeliveryCost,
} from '@/services/purchasing-org/suppliers.service';
import { type CommandOptions, useSupplierCommand } from './command';
import { PO_SUPPLIER_DELIVERY_COSTS_TABLE_KEY } from './keys';

// Fetches the freight, insurance and customs agreed with a supplier in the purchasing organization; self-gates on the
// delivery costs view permission
export function useSupplierDeliveryCostsTable(supplierId: string) {
  const { available } = usePermission(PO_SUPPLIERS.deliveryCosts.view);
  return useQuery<SupplierDeliveryCostsTableResponse, AxiosError>({
    queryKey: PO_SUPPLIER_DELIVERY_COSTS_TABLE_KEY(supplierId),
    queryFn: () => getSupplierDeliveryCostsTable(supplierId),
    enabled: !!supplierId && available,
  });
}

// Adds a delivery cost agreed with a supplier
export function useAddSupplierDeliveryCost(
  supplierId: string,
  options?: CommandOptions<CreateResponse<{ id: string }>, AddSupplierDeliveryCostPayload>,
) {
  return useSupplierCommand(
    (data) => addSupplierDeliveryCost({ supplierId, data }),
    [Tables.supplierDeliveryCosts],
    options,
  );
}

// Changes how a supplier's delivery cost is charged, its breaks, who is paid and when it ends
export function useUpdateSupplierDeliveryCost(
  supplierId: string,
  options?: CommandOptions<SuccessResponse, UpdateSupplierDeliveryCostVars>,
) {
  return useSupplierCommand(
    ({ costId, data }) => updateSupplierDeliveryCost({ supplierId, costId, data }),
    [Tables.supplierDeliveryCosts],
    options,
  );
}

// Deletes a supplier's delivery cost
export function useDeleteSupplierDeliveryCost(supplierId: string, options?: CommandOptions<SuccessResponse, string>) {
  return useSupplierCommand(
    (costId) => deleteSupplierDeliveryCost({ supplierId, costId }),
    [Tables.supplierDeliveryCosts],
    options,
  );
}
