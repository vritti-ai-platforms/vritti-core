import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type {
  AddOutboundDeliveryPackageMaterialVars,
  CreatedOutboundDeliveryPackageMaterial,
} from '@/schemas/outbound-deliveries';
import { addOutboundDeliveryPackageMaterial } from '@/services/site/outbound-deliveries.service';

// Adds packaging material to a package, taking it out of stock, and refreshes the readers of what it wrote
export function useAddOutboundDeliveryPackageMaterial(
  options?: Omit<
    UseMutationOptions<
      CreateResponse<CreatedOutboundDeliveryPackageMaterial>,
      AxiosError,
      AddOutboundDeliveryPackageMaterialVars
    >,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation<
    CreateResponse<CreatedOutboundDeliveryPackageMaterial>,
    AxiosError,
    AddOutboundDeliveryPackageMaterialVars
  >({
    ...options,
    mutationFn: addOutboundDeliveryPackageMaterial,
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
