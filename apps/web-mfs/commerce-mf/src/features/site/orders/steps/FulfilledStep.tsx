import { useQueryClient } from '@tanstack/react-query';
import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { Card } from '@vritti/quantum-ui/Card';
import { Empty } from '@vritti/quantum-ui/Empty';
import { Truck } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { useOrderShipmentTracking, useOrderShipping } from '@/hooks/site/orders';
import { isLiveShipment, type OrderDetail } from '@/schemas/orders';
import { courierName } from '../components/CourierEstimate';
import { TrackingCard } from '../components/fulfilled/TrackingCard';
import { TrackingCardSkeleton } from '../components/fulfilled/TrackingCardSkeleton';

// Shows a fulfilled order's latest live shipment as its courier's tracking answers when the step opens
export const FulfilledStep = ({ order }: { order: OrderDetail }) => {
  const queryClient = useQueryClient();
  const shippingQuery = useOrderShipping(order.id);
  const shipment = shippingQuery.data?.shipments.find(isLiveShipment);
  const trackingQuery = useOrderShipmentTracking(order.id, shipment?.id ?? null);
  const tracking = trackingQuery.data;

  // Reads the order and shipment again, once per move, when asking the courier made the server move them
  const moved =
    shipment && tracking && tracking.status !== shipment.status ? `${shipment.status}>${tracking.status}` : null;
  const handledMove = useRef<string | null>(null);
  useEffect(() => {
    if (!moved || handledMove.current === moved) return;
    handledMove.current = moved;
    invalidateWrites(queryClient, [Tables.orders]);
  }, [moved, queryClient]);

  if (shippingQuery.isLoading) return <TrackingCardSkeleton />;
  if (!shipment) {
    return (
      <Card>
        <Empty
          icon={<Truck />}
          title="No shipment to track"
          description="This order was handed over without a courier, so there are no courier updates to show."
        />
      </Card>
    );
  }
  if (trackingQuery.isLoading) return <TrackingCardSkeleton />;
  if (!tracking) {
    return (
      <Alert
        variant="warning"
        title="Tracking not available"
        description={`Where ${courierName(shipment.providerCode)} has this shipment could not be read.`}
        action={
          <Button size="sm" isLoading={trackingQuery.isFetching} onClick={() => trackingQuery.refetch()}>
            Try Again
          </Button>
        }
      />
    );
  }

  return (
    <TrackingCard
      shipment={shipment}
      tracking={tracking}
      courier={shippingQuery.data?.couriers.find((option) => option.accountId === shipment.accountId)}
      isRefreshing={trackingQuery.isFetching}
      onRefresh={() => trackingQuery.refetch()}
    />
  );
};
