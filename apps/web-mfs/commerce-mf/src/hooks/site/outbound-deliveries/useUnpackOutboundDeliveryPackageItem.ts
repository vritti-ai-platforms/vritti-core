import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { UnpackOutboundDeliveryPackageItemVars } from '@/schemas/outbound-deliveries';
import { unpackOutboundDeliveryPackageItem } from '@/services/site/outbound-deliveries.service';

// Takes packed stock back out of a package, unverifying its pick, and refreshes the delivery
export function useUnpackOutboundDeliveryPackageItem(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, UnpackOutboundDeliveryPackageItemVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, UnpackOutboundDeliveryPackageItemVars>({
    ...options,
    mutationFn: unpackOutboundDeliveryPackageItem,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.deliveryPackageItems, Tables.deliveryAllocations]);
      options?.onSuccess?.(...args);
    },
  });
}
