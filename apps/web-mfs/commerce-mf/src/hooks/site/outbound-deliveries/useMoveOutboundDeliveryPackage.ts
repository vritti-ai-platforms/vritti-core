import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { MoveOutboundDeliveryPackageVars } from '@/schemas/outbound-deliveries';
import { moveOutboundDeliveryPackage } from '@/services/site/outbound-deliveries.service';

// Moves a packed package to another shipping area; its held stock moves with it, written to the ledger
export function useMoveOutboundDeliveryPackage(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, MoveOutboundDeliveryPackageVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, MoveOutboundDeliveryPackageVars>({
    ...options,
    mutationFn: moveOutboundDeliveryPackage,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.deliveryPackages,
        Tables.deliveryAllocations,
        Tables.inventoryItemQuants,
        Tables.inventoryItemLedger,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
