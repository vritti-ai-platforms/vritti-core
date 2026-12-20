import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { AddOutboundDeliveryPackageMaterialsVars } from '@/schemas/outbound-deliveries';
import { addOutboundDeliveryPackageMaterials } from '@/services/site/outbound-deliveries.service';

// Adds several packaging materials to a package in one go, taking them out of stock, and refreshes the readers of what
// it wrote
export function useAddOutboundDeliveryPackageMaterials(
  options?: Omit<
    UseMutationOptions<SuccessResponse, AxiosError, AddOutboundDeliveryPackageMaterialsVars>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, AddOutboundDeliveryPackageMaterialsVars>({
    ...options,
    mutationFn: addOutboundDeliveryPackageMaterials,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.deliveryPackageMaterials,
        Tables.deliveryAllocations,
        Tables.inventoryItemQuants,
        Tables.inventoryItemLedger,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
