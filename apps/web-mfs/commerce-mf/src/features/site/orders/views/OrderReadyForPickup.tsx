import type { OrderDetail } from '@/schemas/orders';
import { OrderCourier } from './OrderCourier';
import { OrderPickList } from './OrderPickList';

// An order waiting for its courier: the shipment booked for it, then what was packed, with its packaging, and the
// shipping location each part waits in
export const OrderReadyForPickup = ({ order, readOnly }: { order: OrderDetail; readOnly: boolean }) => (
  <div className="flex flex-col gap-6">
    <OrderCourier order={order} readOnly={readOnly} />
    <OrderPickList order={order} />
  </div>
);
