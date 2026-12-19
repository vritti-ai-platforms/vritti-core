import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { CreditCard, Eye } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOrder } from '@/hooks/site/orders';
import { OrderAttentionAlerts } from './components/OrderAttentionAlerts';
import { OrderDangerZone } from './components/OrderDangerZone';
import { OrderHoldActions } from './components/OrderHoldActions';
import { OrderOverview } from './components/OrderOverview';
import { OrderStatusBadges } from './components/OrderStatusBadges';
import { OrderStepBadge } from './components/OrderStepBadge';
import { orderStepperProps } from './components/OrderStepBar';
import { OrderTransportDocument } from './components/OrderTransportDocument';
import { orderStatusStep } from './components/order-flow';
import { ORDER_CHANNEL_LABELS, ORDER_TYPE_LABELS } from './components/order-labels';
import { OrderStepView } from './steps/OrderStepView';

// `…/orders/<number~id>` — an order's header, its statuses as steps and the view of the status looked at: the one it
// is on by default; one behind it opens read-only
export const OrderDetailPage = () => {
  const fmt = useFormatters();
  const navigate = useNavigate();
  const { id } = useSlugParams('orderSlug');
  const { data: order } = useOrder(id);
  const infoDialog = useDialog();
  const current = orderStatusStep(order);
  // The step picked on the bar, dropped once the order moves on so the new step opens
  const [selection, setSelection] = useState({ step: current, viewed: current });
  const viewed = selection.step === current ? selection.viewed : current;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={order.orderNumber}
        titleSlot={
          <div className="flex items-center gap-2">
            <OrderStepBadge order={order} />
            <OrderStatusBadges order={order} show={['payment']} />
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
        stepper={orderStepperProps(order, viewed, (status) => setSelection({ step: current, viewed: status }))}
        defaultStepperMode="collapsed"
      />

      <OrderAttentionAlerts order={order} />

      {order.b2b && <OrderTransportDocument order={order} />}

      <OrderStepView order={order} viewed={viewed} />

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
