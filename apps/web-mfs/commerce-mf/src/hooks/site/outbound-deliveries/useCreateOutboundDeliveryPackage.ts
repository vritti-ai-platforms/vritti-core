import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { CreateResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { CreatedOutboundDeliveryPackage, CreateOutboundDeliveryPackageVars } from '@/schemas/outbound-deliveries';
import { createOutboundDeliveryPackage } from '@/services/site/outbound-deliveries.service';

// Opens a new package on the delivery, taking its packaging type's material out of stock, and refreshes the readers of what it wrote
export function useCreateOutboundDeliveryPackage(
  options?: Omit<
    UseMutationOptions<CreateResponse<CreatedOutboundDeliveryPackage>, AxiosError, CreateOutboundDeliveryPackageVars>,
    'mutationFn'
  >,
) {
  const queryClient = useQueryClient();

  return useMutation<CreateResponse<CreatedOutboundDeliveryPackage>, AxiosError, CreateOutboundDeliveryPackageVars>({
    ...options,
    mutationFn: createOutboundDeliveryPackage,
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
