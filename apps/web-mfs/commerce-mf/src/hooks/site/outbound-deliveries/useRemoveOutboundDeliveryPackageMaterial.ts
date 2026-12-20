import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { RemoveOutboundDeliveryPackageMaterialVars } from '@/schemas/outbound-deliveries';
import { removeOutboundDeliveryPackageMaterial } from '@/services/site/outbound-deliveries.service';

// Takes a material out of a package, restocking or wasting it, and refreshes the readers of what it wrote
export function useRemoveOutboundDeliveryPackageMaterial(
  options?: Omit<
    UseMutationOptions<SuccessResponse, AxiosError, RemoveOutboundDeliveryPackageMaterialVars>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, RemoveOutboundDeliveryPackageMaterialVars>({
    ...options,
    mutationFn: removeOutboundDeliveryPackageMaterial,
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
