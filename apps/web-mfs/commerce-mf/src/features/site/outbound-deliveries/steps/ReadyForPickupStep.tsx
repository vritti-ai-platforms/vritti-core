import { useOutboundDeliveryShippingInStep } from '@/hooks/site/outbound-deliveries';
import { isLiveShipment, type OutboundDeliveryDetail } from '@/schemas/outbound-deliveries';
import { ShipmentCard } from '../components/ready-for-pickup/ShipmentCard';
import { ShipmentCardSkeleton } from '../components/ready-for-pickup/ShipmentCardSkeleton';

// Shows the shipment booked for the delivery, with its packages, labels and cancelling before pickup
export const ReadyForPickupStep = ({
  delivery,
  readOnly = false,
}: {
  delivery: OutboundDeliveryDetail;
  readOnly?: boolean;
}) => {
  const shippingQuery = useOutboundDeliveryShippingInStep(delivery);
  const shipping = shippingQuery.data;

  if (shippingQuery.isLoading || !shipping) return <ShipmentCardSkeleton />;

  const latest = shipping.shipments[0];
  if (!latest || !isLiveShipment(latest)) return null;
  const courier = shipping.couriers.find((option) => option.accountId === latest.accountId);
  return <ShipmentCard delivery={delivery} shipment={latest} courier={courier} readOnly={readOnly} />;
};
