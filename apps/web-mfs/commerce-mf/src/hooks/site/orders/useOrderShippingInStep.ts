import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { isLiveShipment, type OrderDetail } from '@/schemas/orders';
import { useOrderShipping } from './useOrderShipping';

// Reads the order's shipping, and the order again when that read made the server bring its status in step with its booking
export function useOrderShippingInStep(order: OrderDetail) {
  const queryClient = useQueryClient();
  const shippingQuery = useOrderShipping(order.id);
  const shipping = shippingQuery.data;
  const live = shipping?.shipments.find(isLiveShipment);
  const outOfStep =
    !!shipping && ((order.status === 'SHIPMENT_PENDING' && !!live) || (order.status === 'READY_FOR_PICKUP' && !live));

  useEffect(() => {
    if (outOfStep) invalidateWrites(queryClient, [Tables.orders]);
  }, [outOfStep, queryClient]);

  return shippingQuery;
}
