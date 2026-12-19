import { Badge } from '@vritti/quantum-ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import type { OrderDetail } from '@/schemas/orders';
import { OrderAmountBreakdown } from './OrderAmountBreakdown';
import { OrderDeliveries } from './OrderDeliveries';
import { OrderStatusBadges } from './OrderStatusBadges';
import { ORDER_CHANNEL_LABELS, ORDER_TYPE_LABELS } from './order-labels';

interface OrderOverviewProps {
  order: OrderDetail;
}

// The order at a glance: what it is, who it is for — a customer, or for a B2B order the buying site and its PO — the
// deliveries it left in, and how its total is made up
export const OrderOverview = ({ order }: OrderOverviewProps) => {
  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Order Info</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <DetailField label="Order Number" type="string" mono value={order.orderNumber} />
          <DetailField
            label="Type"
            type="string"
            value={<Badge variant="outline">{ORDER_TYPE_LABELS[order.type]}</Badge>}
          />
          <DetailField label="Channel" type="string" value={ORDER_CHANNEL_LABELS[order.channel]} />
          {order.b2b && <DetailField label="Purchase Order" type="string" mono value={order.b2b.purchaseOrderNumber} />}
          {order.b2b && (
            <DetailField
              label="Billing"
              type="string"
              value={order.b2b.invoiceExpected ? 'Invoiced per delivery' : 'Not billed (same registration)'}
            />
          )}
          <DetailField label="Placed At" type="dateTime" value={order.placedAt} />
          <DetailField
            label="Order Status"
            type="string"
            value={<OrderStatusBadges order={order} show={['status']} />}
          />
          <DetailField label="Payment" type="string" value={<OrderStatusBadges order={order} show={['payment']} />} />
          {order.shipmentStatus && (
            <DetailField
              label="Delivery"
              type="string"
              value={<OrderStatusBadges order={order} show={['delivery']} />}
            />
          )}
          {order.fulfilledAt && <DetailField label="Handed Over At" type="dateTime" value={order.fulfilledAt} />}
          {order.deliveredAt && <DetailField label="Delivered At" type="dateTime" value={order.deliveredAt} />}
          {order.completedAt && <DetailField label="Completed At" type="dateTime" value={order.completedAt} />}
          {order.cancelledAt && <DetailField label="Cancelled At" type="dateTime" value={order.cancelledAt} />}
          {order.cancelledByCustomer !== null && (
            <DetailField label="Cancelled By" type="string" value={order.cancelledByCustomer ? 'Customer' : 'Staff'} />
          )}
          <DetailField label="Notes" type="string" value={order.notes} className="col-span-full" />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{order.b2b ? 'Buying Site' : 'Customer'}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <DetailField label="Name" type="string" value={order.customerName} />
          <DetailField label="Phone" type="string" value={order.customerPhone} />
          {order.shipmentAddress && (
            <DetailField
              label="Shipment Address"
              type="address"
              value={order.shipmentAddress}
              className="col-span-full"
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Deliveries</CardTitle>
        </CardHeader>
        <CardContent>
          <OrderDeliveries order={order} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Amount Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <OrderAmountBreakdown order={order} />
        </CardContent>
      </Card>
    </div>
  );
};
