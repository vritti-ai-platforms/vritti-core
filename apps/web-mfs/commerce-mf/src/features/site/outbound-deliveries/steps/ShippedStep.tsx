import { useQueryClient } from '@tanstack/react-query';
import { Alert } from '@vritti/quantum-ui/Alert';
import { Button } from '@vritti/quantum-ui/Button';
import { Card } from '@vritti/quantum-ui/Card';
import { Empty } from '@vritti/quantum-ui/Empty';
import { Truck } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { invalidateWrites, Tables } from '@/hooks/shared/invalidation';
import { useOutboundDeliveryShipmentTracking, useOutboundDeliveryShipping } from '@/hooks/site/outbound-deliveries';
import { isLiveShipment, type OutboundDeliveryDetail } from '@/schemas/outbound-deliveries';
import { courierName } from '../components/CourierEstimate';
import { TrackingCard } from '../components/shipped/TrackingCard';
import { TrackingCardSkeleton } from '../components/shipped/TrackingCardSkeleton';

// Shows a fulfilled delivery's latest live shipment as its courier's tracking answers when the step opens
export const ShippedStep = ({ delivery }: { delivery: OutboundDeliveryDetail }) => {
  const queryClient = useQueryClient();
  const shippingQuery = useOutboundDeliveryShipping(delivery.id);
  const shipment = shippingQuery.data?.shipments.find(isLiveShipment);
  const trackingQuery = useOutboundDeliveryShipmentTracking(delivery.id, shipment?.id ?? null);
  const tracking = trackingQuery.data;

  // Reads the delivery and shipment again, once per move, when asking the courier made the server move them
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
          description="This outbound delivery was handed over without a courier, so there are no courier updates to show."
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
