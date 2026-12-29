import { useFeaturePaths } from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import { DropdownMenu, type MenuItem } from '@vritti/quantum-ui/DropdownMenu';
import { dialogLink, useConfirm } from '@vritti/quantum-ui/hooks';
import { Ban, MapPin, MoreVertical, PackageCheck, Pencil, Truck } from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import { RECEIVE_DELIVERY_LINK } from '@/components/goods-receipts/GoodsReceiptsTable';
import {
  type InboundDeliveryData,
  type InboundDeliverySource,
  InboundDeliverySourceValues,
  inboundDeliveryStatusConfig,
  type ManualInboundDeliveryStatus,
  manualInboundDeliveryStatusTransitions,
} from '@/schemas/inbound-deliveries';
import { goodsReceiptPath, goodsReceiptsPath } from '@/utils/featurePaths';
import type { InboundDeliveriesBinding, InboundDeliveryMutationsBinding } from './bindings';
import { UpdateInboundDeliveryDialog } from './forms/UpdateInboundDeliveryDialog';

const RECEIVED_HERE: InboundDeliverySource[] = [
  InboundDeliverySourceValues.ANNOUNCED,
  InboundDeliverySourceValues.SHIPPED,
];

const FORWARD_STEPS: {
  status: Exclude<ManualInboundDeliveryStatus, 'CANCELLED'>;
  label: string;
  icon: typeof Truck;
}[] = [
  { status: 'IN_TRANSIT', label: 'Mark In Transit', icon: Truck },
  { status: 'ARRIVED', label: 'Mark Arrived', icon: MapPin },
];

interface InboundDeliveryActionsProps {
  binding: InboundDeliveriesBinding;
  delivery: InboundDeliveryData;
  // The import it arrives on still needs something before it can be received
  isBlocked: boolean;
}

// The delivery's header actions: where the binding enters deliveries, its manual status steps and the Actions menu; and
// receiving it — the goods receipts list opens with the delivery preselected, or its draft receipt opens
export const InboundDeliveryActions: React.FC<InboundDeliveryActionsProps> = ({ binding, delivery, isBlocked }) => {
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const draftReceiptPath = delivery.draftGoodsReceiptId
    ? goodsReceiptPath(featurePaths, { id: delivery.draftGoodsReceiptId })
    : undefined;
  const receivePath = goodsReceiptsPath(
    featurePaths,
    dialogLink(RECEIVE_DELIVERY_LINK, { inboundDeliveryId: delivery.id }),
  );
  const receiveAction = !RECEIVED_HERE.includes(delivery.source) ? null : draftReceiptPath ? (
    <Button
      size="sm"
      permission={binding.receivePermission}
      startAdornment={<PackageCheck className="size-4" />}
      onClick={() => navigate(draftReceiptPath)}
    >
      Open Draft Receipt
    </Button>
  ) : (
    delivery.canReceive &&
    receivePath && (
      <Button
        size="sm"
        permission={binding.receivePermission}
        startAdornment={<PackageCheck className="size-4" />}
        disabled={isBlocked}
        disabledTip="Complete the import it arrives on first"
        onClick={() => navigate(receivePath)}
      >
        Receive
      </Button>
    )
  );

  return (
    <div className="flex items-center gap-2">
      {binding.mutations && <DeliveryWorkflowActions mutations={binding.mutations} delivery={delivery} />}
      {receiveAction}
    </div>
  );
};

interface DeliveryWorkflowActionsProps {
  mutations: InboundDeliveryMutationsBinding;
  delivery: InboundDeliveryData;
}

// The manual status steps and the Actions menu of a delivery the site enters
const DeliveryWorkflowActions: React.FC<DeliveryWorkflowActionsProps> = ({ mutations, delivery }) => {
  const { permissions } = mutations;
  const confirm = useConfirm();
  const updateStatusMutation = mutations.useUpdateStatus();

  const { deliveryNumber, status } = delivery;
  const allowed = manualInboundDeliveryStatusTransitions[status];
  const forwardSteps = FORWARD_STEPS.filter((step) => allowed.includes(step.status));
  const canCancel = delivery.canCancel && allowed.includes('CANCELLED');
  // Confirms and applies a manual status step
  const handleStatusChange = (nextStatus: ManualInboundDeliveryStatus, label: string) => {
    void confirm({
      title: `${label}?`,
      description: `"${deliveryNumber}" will move to "${inboundDeliveryStatusConfig[nextStatus].label}".`,
      confirmLabel: label,
      onConfirm: () => updateStatusMutation.mutateAsync({ id: delivery.id, status: nextStatus }),
    });
  };

  // Confirms and cancels the delivery; its purchase order lines stay open
  const handleCancel = () => {
    void confirm({
      title: `Cancel "${deliveryNumber}"?`,
      description: `"${deliveryNumber}" will be marked as cancelled and can no longer be received. Its purchase order lines stay open. This cannot be undone.`,
      confirmLabel: 'Cancel Inbound Delivery',
      variant: 'destructive',
      onConfirm: () => updateStatusMutation.mutateAsync({ id: delivery.id, status: 'CANCELLED' }),
    });
  };

  const menuItems: MenuItem[] = [
    {
      type: 'dialog',
      id: 'edit',
      label: 'Edit Details',
      icon: Pencil,
      permission: permissions.edit,
      hidden: !delivery.isEditable,
      dialog: {
        title: 'Edit Inbound Delivery',
        description: "Change when the delivery is expected, how it travels and the supplier's delivery note.",
        content: (close) => (
          <UpdateInboundDeliveryDialog mutations={mutations} delivery={delivery} onSuccess={close} onCancel={close} />
        ),
      },
    },
    {
      type: 'item',
      id: 'cancel',
      label: 'Cancel Inbound Delivery',
      icon: Ban,
      variant: 'destructive',
      permission: permissions.edit,
      hidden: !canCancel,
      disabled: updateStatusMutation.isPending,
      onClick: handleCancel,
    },
  ];
  const hasMenuItems = delivery.isEditable || canCancel;

  return (
    <>
      {hasMenuItems && (
        <DropdownMenu
          trigger={{
            children: (
              <Button size="sm" variant="outline" endAdornment={<MoreVertical className="size-4" />}>
                Actions
              </Button>
            ),
          }}
          items={menuItems}
          align="end"
        />
      )}
      {forwardSteps.map((step) => (
        <Button
          key={step.status}
          size="sm"
          variant="outline"
          permission={permissions.edit}
          startAdornment={<step.icon className="size-4" />}
          onClick={() => handleStatusChange(step.status, step.label)}
          isLoading={updateStatusMutation.isPending && updateStatusMutation.variables?.status === step.status}
        >
          {step.label}
        </Button>
      ))}
    </>
  );
};
