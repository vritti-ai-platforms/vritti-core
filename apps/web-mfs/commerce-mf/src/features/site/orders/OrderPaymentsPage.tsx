import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { Plus, Wallet } from 'lucide-react';
import { useOrder, useOrderCounts } from '@/hooks/site/orders';
import { isStaffPaymentStatus } from '@/schemas/orders';
import { OrderManualPayments } from './components/OrderManualPayments';
import { OrderPaymentSummary } from './components/OrderPaymentSummary';
import { OrderPayments } from './components/OrderPayments';
import { OrderStatusBadges } from './components/OrderStatusBadges';
import { RecordPaymentDialog } from './forms/payments/ManualPaymentDialog';
import { SetPaymentStatusDialog } from './forms/payments/SetPaymentStatusDialog';

// `…/orders/<number~id>/payments` — where the order's money stands, the payments staff recorded by hand, and every
// payment taken through a gateway with its refunds
export const OrderPaymentsPage = () => {
  const { id } = useSlugParams('orderSlug');
  const { data: order } = useOrder(id);
  const { data: counts, isLoading: countsLoading } = useOrderCounts(order.id);
  const recordDialog = useDialog();
  const statusDialog = useDialog();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`${order.orderNumber} Payments`}
        titleSlot={<OrderStatusBadges order={order} show={['payment']} />}
        description="Where the order's money stands, the payments recorded for it, and any taken through a gateway"
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              permission={SITE_ORDERS.payments.edit}
              disabled={!isStaffPaymentStatus(order.paymentStatus)}
              disabledTip={
                order.paymentStatus === null
                  ? 'A B2B order is settled on its billing, not paid here.'
                  : 'The gateway payment of this order is being refunded, so its status follows the refund.'
              }
              startAdornment={<Wallet className="size-4" />}
              onClick={statusDialog.open}
            >
              Set Payment Status
            </Button>
            <Button
              size="sm"
              permission={SITE_ORDERS.payments.add}
              startAdornment={<Plus className="size-4" />}
              onClick={recordDialog.open}
            >
              Record Payment
            </Button>
          </div>
        }
      />

      <OrderPaymentSummary order={order} />

      <Tabs
        tabs={[
          {
            value: 'recorded',
            label: 'Recorded',
            count: counts?.manualPaymentCount,
            countLoading: countsLoading,
            permission: SITE_ORDERS.payments.view,
            content: <OrderManualPayments order={order} />,
          },
          {
            value: 'online',
            label: 'Online',
            count: counts?.paymentCount,
            countLoading: countsLoading,
            permission: SITE_ORDERS.payments.view,
            content: <OrderPayments orderId={order.id} />,
          },
        ]}
      />

      <Dialog
        handle={recordDialog}
        icon={Plus}
        title="Record Payment"
        description={`A payment taken for ${order.orderNumber} in cash, by UPI, bank transfer or card machine. Set the payment status separately.`}
        content={(close) => <RecordPaymentDialog order={order} onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={statusDialog}
        icon={Wallet}
        title="Set Payment Status"
        description={`Where the money of ${order.orderNumber} stands. It does not change by itself as payments are recorded.`}
        className="max-w-2xl"
        content={(close) => <SetPaymentStatusDialog order={order} onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
