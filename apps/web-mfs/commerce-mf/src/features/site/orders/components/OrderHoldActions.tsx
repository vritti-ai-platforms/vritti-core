import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { PauseCircle, PlayCircle } from 'lucide-react';
import type React from 'react';
import { useReleaseOrderHold } from '@/hooks/site/orders';
import type { OrderData } from '@/schemas/orders';
import { HoldOrderDialog } from '../forms/HoldOrderDialog';

// Pausing the order while it waits or is being packed, and lifting the pause
export const OrderHoldActions: React.FC<{ order: OrderData }> = ({ order }) => {
  const confirm = useConfirm();
  const holdDialog = useDialog();
  const releaseHoldMutation = useReleaseOrderHold();

  const handleReleaseHold = async () => {
    const confirmed = await confirm({
      title: 'Lift the hold?',
      description: 'The order carries on from the step it was paused at.',
      confirmLabel: 'Lift Hold',
    });
    if (confirmed) releaseHoldMutation.mutate({ id: order.id });
  };

  if (order.availableActions.includes('RELEASE_HOLD')) {
    return (
      <Button
        size="sm"
        variant="outline"
        permission={SITE_ORDERS.edit}
        startAdornment={<PlayCircle className="size-4" />}
        disabled={releaseHoldMutation.isPending}
        onClick={handleReleaseHold}
      >
        Lift Hold
      </Button>
    );
  }

  if (!order.availableActions.includes('HOLD')) return null;

  return (
    <>
      <Button
        size="sm"
        variant="outline"
        permission={SITE_ORDERS.edit}
        startAdornment={<PauseCircle className="size-4" />}
        onClick={holdDialog.open}
      >
        Put On Hold
      </Button>
      <Dialog
        handle={holdDialog}
        icon={PauseCircle}
        title="Put Order On Hold"
        description="Nothing on the order moves until the hold is lifted."
        content={(close) => <HoldOrderDialog orderId={order.id} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
