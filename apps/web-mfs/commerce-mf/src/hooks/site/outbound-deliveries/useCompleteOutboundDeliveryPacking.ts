import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type { DamagedOutboundDeliveryPick, OutboundDeliveryPackageLocation } from '@/schemas/outbound-deliveries';
import { completeOutboundDeliveryPacking } from '@/services/site/outbound-deliveries.service';
import { OUTBOUND_DELIVERY_PICK_LIST_KEY } from './keys';

type Variables = {
  id: string;
  shipped: boolean;
  damagedPicks: DamagedOutboundDeliveryPick[];
  shippingLocationId?: string;
  packageLocations?: OutboundDeliveryPackageLocation[];
};

export function useCompleteOutboundDeliveryPacking(
  options?: Omit<UseMutationOptions<unknown, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<unknown, AxiosError, Variables>({
    ...options,
    mutationFn: completeOutboundDeliveryPacking,
    onSuccess: (...args) => {
      const [, variables] = args;
      invalidateWrites(queryClient, [Tables.outboundDeliveries]);
      queryClient.invalidateQueries({ queryKey: OUTBOUND_DELIVERY_PICK_LIST_KEY(variables.id) });
      options?.onSuccess?.(...args);
    },
  });
}
