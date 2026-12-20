import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { isLiveShipment, type OutboundDeliveryDetail } from '@/schemas/outbound-deliveries';
import { useOutboundDeliveryShipping } from './useOutboundDeliveryShipping';

// Reads the delivery's shipping, and the delivery again when that read made the server bring its status in step with its booking
export function useOutboundDeliveryShippingInStep(delivery: OutboundDeliveryDetail) {
  const queryClient = useQueryClient();
  const shippingQuery = useOutboundDeliveryShipping(delivery.id);
  const shipping = shippingQuery.data;
  const live = shipping?.shipments.find(isLiveShipment);
  const outOfStep =
    !!shipping && ((delivery.status === 'PACKED' && !!live) || (delivery.status === 'READY_FOR_PICKUP' && !live));

  useEffect(() => {
    if (outOfStep) invalidateWrites(queryClient, [Tables.outboundDeliveries]);
  }, [outOfStep, queryClient]);

  return shippingQuery;
}
