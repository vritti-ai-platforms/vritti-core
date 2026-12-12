import { useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { useOrder } from '@/hooks/site/orders';
import { OrderPayments } from './components/OrderPayments';
import { OrderStatusBadges } from './components/OrderStatusBadges';

// `…/orders/<number~id>/payments` — every payment taken for the order, with its refunds
export const OrderPaymentsPage = () => {
  const { id } = useSlugParams('orderSlug');
  const { data: order } = useOrder(id);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`${order.orderNumber} Payments`}
        titleSlot={<OrderStatusBadges order={order} show={['payment']} />}
        description="The payment the order was paid with, and any extra payment and its refund"
      />
      <OrderPayments orderId={order.id} />
    </div>
  );
};
