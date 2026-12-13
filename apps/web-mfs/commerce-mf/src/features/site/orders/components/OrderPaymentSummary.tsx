import { Card, CardContent } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import Decimal from '@vritti/quantum-ui/decimal';
import { minorToMajor } from '@vritti/quantum-ui/money';
import type { OrderDetail } from '@/schemas/orders';
import { OrderStatusBadges } from './OrderStatusBadges';

interface OrderPaymentSummaryProps {
  order: OrderDetail;
}

// Where the order's money stands beside what was recorded as paid, so staff see the gap between them
export const OrderPaymentSummary = ({ order }: OrderPaymentSummaryProps) => {
  const total = { currency: order.currencyCode, value: minorToMajor(order.totalAmount, order.currencyCode) };
  const balance = {
    currency: order.currencyCode,
    value: new Decimal(total.value).minus(order.paidAmount.value).toString(),
  };

  return (
    <Card>
      <CardContent className="grid grid-cols-2 gap-6 pt-6 md:grid-cols-4">
        <DetailField
          label="Payment Status"
          type="string"
          value={<OrderStatusBadges order={order} show={['payment']} />}
        />
        <DetailField label="Order Total" type="currency" value={total} />
        <DetailField label="Recorded Paid" type="currency" value={order.paidAmount} />
        <DetailField label="Balance" type="currency" value={balance} />
      </CardContent>
    </Card>
  );
};
