import { type UseMutationOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PO_PURCHASE_ORDERS } from '@vritti/commerce-permissions/purchase-orders';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type {
  AddPurchaseOrderDeliveryCostVars,
  PurchaseOrderDeliveryCostRef,
  PurchaseOrderDeliveryCosts,
  SetDeliveryCostReceiptPayeeVars,
  UpdatePurchaseOrderDeliveryCostVars,
} from '@/schemas/delivery-costs';
import {
  addPurchaseOrderDeliveryCost,
  getPurchaseOrderDeliveryCosts,
  removePurchaseOrderDeliveryCost,
  setDeliveryCostReceiptPayee,
  updatePurchaseOrderDeliveryCost,
  workOutDeliveryCostsAgain,
} from '@/services/purchasing-org/purchase-orders.service';
import { PURCHASE_ORDER_DELIVERY_COSTS_KEY } from './keys';

// Fetches a purchase order's freight, insurance and customs; self-gates on the view permission
export function usePurchaseOrderDeliveryCosts(id: string) {
  const { available } = usePermission(PO_PURCHASE_ORDERS.view);
  return useQuery<PurchaseOrderDeliveryCosts, AxiosError>({
    queryKey: PURCHASE_ORDER_DELIVERY_COSTS_KEY(id),
    queryFn: () => getPurchaseOrderDeliveryCosts(id),
    enabled: available,
  });
}

// Adds a delivery cost to a purchase order
export function useAddPurchaseOrderDeliveryCost(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, AddPurchaseOrderDeliveryCostVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, AddPurchaseOrderDeliveryCostVars>({
    ...options,
    mutationFn: addPurchaseOrderDeliveryCost,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseOrderDeliveryCosts]);
      options?.onSuccess?.(...args);
    },
  });
}

// Changes a delivery cost of a purchase order
export function useUpdatePurchaseOrderDeliveryCost(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UpdatePurchaseOrderDeliveryCostVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, UpdatePurchaseOrderDeliveryCostVars>({
    ...options,
    mutationFn: updatePurchaseOrderDeliveryCost,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseOrderDeliveryCosts]);
      options?.onSuccess?.(...args);
    },
  });
}

// Works a purchase order's delivery costs out again with what its items weigh and measure now
export function useWorkOutDeliveryCostsAgain(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, string>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, string>({
    ...options,
    mutationFn: workOutDeliveryCostsAgain,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseOrderDeliveryCosts]);
      options?.onSuccess?.(...args);
    },
  });
}

// Names who is paid what a goods receipt took of a delivery cost
export function useSetDeliveryCostReceiptPayee(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SetDeliveryCostReceiptPayeeVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, SetDeliveryCostReceiptPayeeVars>({
    ...options,
    mutationFn: setDeliveryCostReceiptPayee,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseOrderDeliveryCosts]);
      options?.onSuccess?.(...args);
    },
  });
}

// Removes a delivery cost from a purchase order
export function useRemovePurchaseOrderDeliveryCost(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, PurchaseOrderDeliveryCostRef>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();
  return useMutation<SuccessResponse, AxiosError, PurchaseOrderDeliveryCostRef>({
    ...options,
    mutationFn: removePurchaseOrderDeliveryCost,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.purchaseOrderDeliveryCosts]);
      options?.onSuccess?.(...args);
    },
  });
}
