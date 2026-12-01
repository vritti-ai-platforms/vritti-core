import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { useConfirm } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import { useUpdateOrderStatus } from '@/hooks/site/orders';
import type { OrderData } from '@/schemas/orders';

// The order's one destructive action: cancelling it. Before it is handed over its shipment is cancelled with it;
// after, the parcel is already with the courier and the order is only marked cancelled
export const OrderDangerZone: React.FC<{ order: OrderData }> = ({ order }) => {
  const confirm = useConfirm();
  const statusMutation = useUpdateOrderStatus();

  const isFulfilled = order.status === 'FULFILLED' || order.status === 'PARTIALLY_FULFILLED';

  const handleCancel = async () => {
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

  if (!order.availableActions.includes('CANCEL')) return null;

  return (
    <DangerZone
      title="Cancel Order"
      description={
        isFulfilled
          ? 'Mark this order cancelled after it was handed over. It stays on record. Its payment is not refunded automatically yet.'
          : 'Stop this order before it is handed over. It stays on record. Its payment is not refunded automatically yet.'
      }
      buttonText="Cancel Order"
      onClick={handleCancel}
      isLoading={statusMutation.isPending}
      permission={SITE_ORDERS.edit}
    />
  );
};
