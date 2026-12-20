import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { OutboundDeliveryPackageVars } from '@/schemas/outbound-deliveries';
import { reopenOutboundDeliveryPackage } from '@/services/site/outbound-deliveries.service';

// Reopens a sealed package and refreshes the delivery
export function useReopenOutboundDeliveryPackage(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, OutboundDeliveryPackageVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, OutboundDeliveryPackageVars>({
    ...options,
    mutationFn: reopenOutboundDeliveryPackage,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.deliveryPackages]);
      options?.onSuccess?.(...args);
    },
  });
}
