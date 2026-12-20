import { type UseMutationOptions, useMutation, useQueryClient } from '@tanstack/react-query';
import type { SuccessResponse } from '@vritti/quantum-ui/types/api-response';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { SealOutboundDeliveryPackageVars } from '@/schemas/outbound-deliveries';
import { sealOutboundDeliveryPackage } from '@/services/site/outbound-deliveries.service';

// Seals a package with its weight and sizes and refreshes the delivery
export function useSealOutboundDeliveryPackage(
  options?: Omit<UseMutationOptions<SuccessResponse, AxiosError, SealOutboundDeliveryPackageVars>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<SuccessResponse, AxiosError, SealOutboundDeliveryPackageVars>({
    ...options,
    mutationFn: sealOutboundDeliveryPackage,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.deliveryPackages]);
      options?.onSuccess?.(...args);
    },
  });
}
