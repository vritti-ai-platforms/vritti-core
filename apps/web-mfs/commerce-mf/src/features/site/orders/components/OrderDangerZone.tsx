import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { Ban } from 'lucide-react';
import type React from 'react';
import { useOrderOutboundDeliveries, useUpdateOrderStatus } from '@/hooks/site/orders';
import { useOutboundDeliveryPickList } from '@/hooks/site/outbound-deliveries';
import type { OrderData } from '@/schemas/orders';
import { type OutboundDeliveryStatus, OutboundDeliveryStatusValues } from '@/schemas/outbound-deliveries';
import { CancelOrderDialog } from '../forms/CancelOrderDialog';

const PACKAGE_STATUSES: OutboundDeliveryStatus[] = [
  OutboundDeliveryStatusValues.PACKING,
  OutboundDeliveryStatusValues.PACKED,
  OutboundDeliveryStatusValues.READY_FOR_PICKUP,
];

// The order's one destructive action: cancelling it. What has not left is taken off its delivery, and packaging
// material in that delivery's packages goes back to stock or is written off, as staff choose; once everything has left,
// the order is only marked cancelled
export const OrderDangerZone: React.FC<{ order: OrderData }> = ({ order }) => {
  const confirm = useConfirm();
  const cancelDialog = useDialog();
  const statusMutation = useUpdateOrderStatus();

  const isFulfilled = order.status === 'FULFILLED' || order.status === 'PARTIALLY_FULFILLED';
  const canCancel = order.availableActions.includes('CANCEL');
  // Packages, and with them packaging material out of stock, exist on a delivery from packing until it leaves
  const deliveriesQuery = useOrderOutboundDeliveries(order.id, { enabled: canCancel });
  const packing = deliveriesQuery.data?.find((delivery) => PACKAGE_STATUSES.includes(delivery.status));
  const pickListQuery = useOutboundDeliveryPickList(packing ? packing.id : null);
  const packages = pickListQuery.data?.packages ?? [];
  const hasMaterial = packages.some((pkg) => pkg.materials.length > 0);

  const handleCancel = () => {
    if (hasMaterial) {
      cancelDialog.open();
      return;
    }
    void confirm({
      title: `Cancel "${order.orderNumber}"?`,
      description: isFulfilled
        ? 'The order is marked cancelled after delivery. What it sent has already left. This cannot be undone.'
        : 'The order stops here and what has not left is taken off its outbound delivery. This cannot be undone.',
      confirmLabel: 'Cancel Order',
      variant: 'destructive',
      onConfirm: () =>
        statusMutation.mutateAsync({
          id: order.id,
          status: isFulfilled ? 'CANCELLED_AFTER_FULFILLMENT' : 'CANCELLED_BEFORE_FULFILLMENT',
        }),
    });
  };

  if (!canCancel) return null;

  return (
    <>
      <DangerZone
        title="Cancel Order"
        description={
          isFulfilled
            ? 'Mark this order cancelled after it was delivered. It stays on record. Its payment is not refunded automatically yet.'
            : 'Stop this order before it is delivered. It stays on record. Its payment is not refunded automatically yet.'
        }
        buttonText="Cancel Order"
        onClick={handleCancel}
        disabled={deliveriesQuery.isLoading || pickListQuery.isLoading}
        isLoading={statusMutation.isPending}
        permission={SITE_ORDERS.cancel}
      />
      <Dialog
        handle={cancelDialog}
        icon={Ban}
        iconVariant="destructive"
        title={`Cancel "${order.orderNumber}"?`}
        description="The order stops here and what has not left is taken off its outbound delivery. Say where each packaging material in its packages goes. This cannot be undone."
        content={(close) => <CancelOrderDialog order={order} packages={packages} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
