import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UpdateOutboundDeliveryPackageMaterialVars } from '@/schemas/outbound-deliveries';
import { updateOutboundDeliveryPackageMaterial } from '@/services/site/outbound-deliveries.service';

// Changes how much of a material a package uses, taking or returning the difference, and refreshes its readers
export function useUpdateOutboundDeliveryPackageMaterial(
  options?: Omit<
    UseMutationOptions<SuccessResponse, AxiosError, UpdateOutboundDeliveryPackageMaterialVars>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, UpdateOutboundDeliveryPackageMaterialVars>({
    ...options,
    mutationFn: updateOutboundDeliveryPackageMaterial,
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
