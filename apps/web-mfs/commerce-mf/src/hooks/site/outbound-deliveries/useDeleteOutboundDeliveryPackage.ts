import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { DeleteOutboundDeliveryPackageVars } from '@/schemas/outbound-deliveries';
import { deleteOutboundDeliveryPackage } from '@/services/site/outbound-deliveries.service';

// Deletes an open, empty package, restocking or wasting its material, and refreshes the readers of what it wrote
export function useDeleteOutboundDeliveryPackage(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, DeleteOutboundDeliveryPackageVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, DeleteOutboundDeliveryPackageVars>({
    ...options,
    mutationFn: deleteOutboundDeliveryPackage,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [
        Tables.deliveryPackages,
        Tables.deliveryPackageMaterials,
        Tables.deliveryAllocations,
        Tables.inventoryItemQuants,
        Tables.inventoryItemLedger,
      ]);
      options?.onSuccess?.(...args);
    },
  });
}
