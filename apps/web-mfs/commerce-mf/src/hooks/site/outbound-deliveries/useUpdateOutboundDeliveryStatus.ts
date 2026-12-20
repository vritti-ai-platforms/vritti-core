import type { UseMutationOptions } from '@tanstack/react-query';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AxiosError } from 'axios';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import type {
  DamagedOutboundDeliveryPick,
  OutboundDeliveryData,
  OutboundDeliveryStatus,
} from '@/schemas/outbound-deliveries';
import { updateOutboundDeliveryStatus } from '@/services/site/outbound-deliveries.service';

type Variables = { id: string; status: OutboundDeliveryStatus; damagedPicks?: DamagedOutboundDeliveryPick[] };

// Starts packing a delivery, or hands over one nobody ships
export function useUpdateOutboundDeliveryStatus(
  options?: Omit<UseMutationOptions<OutboundDeliveryData, AxiosError, Variables>, 'mutationFn'>,
) {
  const queryClient = useQueryClient();

  return useMutation<OutboundDeliveryData, AxiosError, Variables>({
    ...options,
    mutationFn: updateOutboundDeliveryStatus,
    onSuccess: (...args) => {
      invalidateWrites(queryClient, [Tables.outboundDeliveries, Tables.orders]);
      options?.onSuccess?.(...args);
    },
  });
}
