import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { Ban } from 'lucide-react';
import type React from 'react';
import { useOrderPickList, useUpdateOrderStatus } from '@/hooks/site/orders';
import type { OrderData, OrderStatus } from '@/schemas/orders';
import { CancelOrderDialog } from '../forms/CancelOrderDialog';

const PACKAGE_STATUSES: OrderStatus[] = ['PACKING_IN_PROGRESS', 'SHIPMENT_PENDING', 'READY_FOR_PICKUP'];

// The order's one destructive action: cancelling it. Before it is handed over its shipment is cancelled with it, and
// packaging material in its packages goes back to stock or is written off, as staff choose; after, the parcel is
// already with the courier and the order is only marked cancelled
export const OrderDangerZone: React.FC<{ order: OrderData }> = ({ order }) => {
  const confirm = useConfirm();
  const cancelDialog = useDialog();
  const statusMutation = useUpdateOrderStatus();

  const isFulfilled = order.status === 'FULFILLED' || order.status === 'PARTIALLY_FULFILLED';
  const canCancel = order.availableActions.includes('CANCEL');
  // Packages, and with them packaging material out of stock, exist from packing until the hand-over
  const pickListQuery = useOrderPickList(canCancel && PACKAGE_STATUSES.includes(order.status) ? order.id : null);
  const packages = pickListQuery.data?.packages ?? [];
  const hasMaterial = packages.some((pkg) => pkg.materials.length > 0);

  const handleCancel = async () => {
    if (hasMaterial) {
      cancelDialog.open();
      return;
    }
    const confirmed = await confirm({
      title: `Cancel "${order.orderNumber}"?`,
      description: isFulfilled
        ? 'The order is marked cancelled after fulfillment. Its parcel is already with the courier. This cannot be undone.'
        : 'The order stops here and its shipment is cancelled. This cannot be undone.',
      confirmLabel: 'Cancel Order',
      variant: 'destructive',
    });
    if (confirmed) {
      statusMutation.mutate({
        id: order.id,
        status: isFulfilled ? 'CANCELLED_AFTER_FULFILLMENT' : 'CANCELLED_BEFORE_FULFILLMENT',
      });
    }
  };

  if (!canCancel) return null;

  return (
    <>
      <DangerZone
        title="Cancel Order"
        description={
          isFulfilled
            ? 'Mark this order cancelled after it was handed over. It stays on record. Its payment is not refunded automatically yet.'
            : 'Stop this order before it is handed over. It stays on record. Its payment is not refunded automatically yet.'
        }
        buttonText="Cancel Order"
        onClick={handleCancel}
        disabled={pickListQuery.isLoading}
        isLoading={statusMutation.isPending}
        permission={SITE_ORDERS.edit}
      />
      <Dialog
        handle={cancelDialog}
        icon={Ban}
        iconVariant="destructive"
        title={`Cancel "${order.orderNumber}"?`}
        description="The order stops here and its shipment is cancelled. Say where each packaging material in its packages goes. This cannot be undone."
        content={(close) => <CancelOrderDialog order={order} packages={packages} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
