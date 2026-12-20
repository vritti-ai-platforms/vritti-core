import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { CreditCard, Eye } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useOrder } from '@/hooks/site/orders';
import { OrderAttentionAlerts } from './components/OrderAttentionAlerts';
import { OrderDangerZone } from './components/OrderDangerZone';
import { OrderHoldActions } from './components/OrderHoldActions';
import { OrderItems } from './components/OrderItems';
import { OrderOutboundDeliveries } from './components/OrderOutboundDeliveries';
import { OrderOverview } from './components/OrderOverview';
import { OrderStatusBadges } from './components/OrderStatusBadges';
import { ORDER_CHANNEL_LABELS, ORDER_TYPE_LABELS } from './components/order-labels';

// `…/orders/<number~id>` — an order's header, what was ordered and the deliveries it goes out on. Packing and shipping
// happen on each delivery's own page
export const OrderDetailPage = () => {
  const fmt = useFormatters();
  const navigate = useNavigate();
  const { id } = useSlugParams('orderSlug');
  const { data: order } = useOrder(id);
  const infoDialog = useDialog();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={order.orderNumber}
        titleSlot={
          <div className="flex items-center gap-2">
            <OrderStatusBadges order={order} show={['status', 'payment']} />
          </div>
        }
        description={[
          ORDER_TYPE_LABELS[order.type],
          ORDER_CHANNEL_LABELS[order.channel],
          `Placed ${fmt.date(order.placedAt).primary}`,
        ].join(' · ')}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              permission={SITE_ORDERS.view}
              startAdornment={<Eye className="size-4" />}
              onClick={infoDialog.open}
            >
              View
            </Button>
            <Button
              size="sm"
              variant="outline"
              permission={SITE_ORDERS.payments.view}
              startAdornment={<CreditCard className="size-4" />}
              onClick={() => navigate('payments')}
            >
              Payments
            </Button>
            <OrderHoldActions order={order} />
          </div>
        }
      />

      <OrderAttentionAlerts order={order} />

      <OrderItems order={order} />

      <Card>
        <CardHeader>
          <CardTitle>Outbound Deliveries</CardTitle>
        </CardHeader>
        <CardContent>
          <OrderOutboundDeliveries order={order} />
        </CardContent>
      </Card>

      <OrderDangerZone order={order} />

      <Dialog
        handle={infoDialog}
        icon={Eye}
        title={order.orderNumber}
        description="The order, its customer and how its total is made up."
        className="max-w-4xl"
      >
        <OrderOverview order={order} />
      </Dialog>
    </div>
  );
};
