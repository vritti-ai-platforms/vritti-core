import { useOrderShippingInStep } from '@/hooks/site/orders';
import { isLiveShipment, type OrderDetail } from '@/schemas/orders';
import { ShipmentCard } from '../components/ready-for-pickup/ShipmentCard';
import { ShipmentCardSkeleton } from '../components/ready-for-pickup/ShipmentCardSkeleton';

// Shows the shipment booked for the order, with its packages, labels and cancelling before pickup
export const ReadyForPickupStep = ({ order, readOnly = false }: { order: OrderDetail; readOnly?: boolean }) => {
  const shippingQuery = useOrderShippingInStep(order);
  const shipping = shippingQuery.data;

  if (shippingQuery.isLoading || !shipping) return <ShipmentCardSkeleton />;

  const latest = shipping.shipments[0];
  if (!latest || !isLiveShipment(latest)) return null;
  const courier = shipping.couriers.find((option) => option.accountId === latest.accountId);
  return <ShipmentCard order={order} shipment={latest} courier={courier} readOnly={readOnly} />;
};
