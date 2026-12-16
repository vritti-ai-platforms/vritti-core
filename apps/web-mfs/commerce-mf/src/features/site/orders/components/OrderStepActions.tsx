import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { PackageCheck, PackageOpen, Undo2 } from 'lucide-react';
import type React from 'react';
import {
  useOrderPickList,
  useUndoOrderPickList,
  useUpdateOrderShipmentStatus,
  useUpdateOrderStatus,
} from '@/hooks/site/orders';
import {
  type OrderAction,
  type OrderData,
  orderPackingProgress,
  orderPickProgress,
  unpackedOrderPicks,
  unverifiedOrderPicks,
} from '@/schemas/orders';
import { CompleteOrderPackingDialog } from '../forms/packing/CompleteOrderPackingDialog';
import { UndoOrderPackingDialog } from '../forms/UndoOrderPackingDialog';
import { UndoOrderPickListDialog } from '../forms/UndoOrderPickListDialog';
import { ORDER_STEP_ACTIONS, ORDER_UNDO_ACTIONS, type OrderActionConfig } from './order-flow';

const TONE_ORDER: OrderActionConfig['tone'][] = ['destructive', 'secondary', 'primary'];
const TONE_VARIANTS = { primary: 'default', secondary: 'outline', destructive: 'outline' } as const;

interface OrderStepActionsProps {
  order: OrderData;
  // The actions this view offers, of those the order allows now
  only: OrderAction[];
  // True on a step the order has left; its actions are shown, but cannot be pressed
  disabled?: boolean;
  // Actions the order cannot take yet, each with why
  blocked?: Partial<Record<OrderAction, string>>;
}

// The steps the order offers now, as buttons: the step forward last and filled, side steps before it. Each is
// confirmed, then moves the order status or the shipment status — the other follows on the server
export const OrderStepActions: React.FC<OrderStepActionsProps> = ({ order, only, disabled = false, blocked = {} }) => {
  const confirm = useConfirm();
  const fmt = useFormatters();
  const statusMutation = useUpdateOrderStatus();
  const deliveryMutation = useUpdateOrderShipmentStatus();
  const undoPickListMutation = useUndoOrderPickList();
  const isPending = statusMutation.isPending || deliveryMutation.isPending || undoPickListMutation.isPending;
  // Packing ends when a shipped order is marked packed, and when an order nobody ships is handed over
  const stockAction: OrderAction = order.shipmentStatus === null ? 'HAND_OVER' : 'MARK_PACKED';
  const takesStock = order.availableActions.includes(stockAction);
  // Going back to Unfulfilled deletes the packages, so it reads them to ask where their packaging material goes
  const canUndoPickList = order.availableActions.includes('UNDO_PICK_LIST');
  const pickListQuery = useOrderPickList(takesStock || canUndoPickList ? order.id : null);
  const shortLines = (pickListQuery.data?.lines ?? []).filter((line) => line.allocatedQuantity < line.quantity);

  // Only verified picks leave the shelf, so packing can end once one is verified; the rest stays behind. An order packed
  // into packages sends what its packages hold, so there a pick counts by how much of it is packed
  const lines = pickListQuery.data?.lines ?? [];
  const packages = pickListQuery.data?.packages ?? [];
  const packaged = packages.length > 0;
  const openPackages = packages.filter((pkg) => !pkg.sealedAt);
  const progress = orderPickProgress(lines);
  const packing = orderPackingProgress(lines);
  const unverified = packaged ? unpackedOrderPicks(lines) : unverifiedOrderPicks(lines);
  const packingDialog = useDialog();
  const isUnverified = packaged ? packing.packed === 0 : progress.total > 0 && progress.verified === 0;
  const hasMaterial = packages.some((pkg) => pkg.materials.length > 0);
  const undoPickListDialog = useDialog();
  const undoPackingDialog = useDialog();

  // What the confirmation says: the lines stock does not cover, so staff know the order goes out partially fulfilled
  const describe = (action: OrderAction, config: OrderActionConfig) => {
    if (action !== stockAction) return config.description;
    if (shortLines.length === 0) return config.description;
    const short = shortLines.map((line) => `${line.name}: ${line.allocatedQuantity} of ${line.quantity}`).join(', ');
    return `Not enough stock for ${short}. Only what is in stock is sent and the order becomes partially fulfilled.`;
  };

  // What the view offers now; when the order allows none of it (a step it has left, a cancelled order) the view's own
  // step is still shown, disabled, rather than an empty toolbar. Packing ends one way for a shipped order and another
  // for one nobody ships, so only the way that fits this order is shown
  const isUndo = (action: OrderAction) => ORDER_UNDO_ACTIONS.includes(action);
  const allowed = disabled ? [] : order.availableActions.filter((action) => only.includes(action) && !isUndo(action));
  const fits = (action: OrderAction) => action !== (order.shipmentStatus === null ? 'MARK_PACKED' : 'HAND_OVER');
  const isInactive = allowed.length === 0;
  // An undo shows on its step whether or not the order allows it now, so staff see why it cannot run
  const undoable = only.filter(isUndo);
  const actions = [...(isInactive ? only.filter((action) => fits(action) && !isUndo(action)) : allowed), ...undoable]
    .flatMap((action) => {
      const config = ORDER_STEP_ACTIONS[action];
      return config ? [{ action, config }] : [];
    })
    .sort((a, b) => TONE_ORDER.indexOf(a.config.tone) - TONE_ORDER.indexOf(b.config.tone));

  // Explains a disabled undo: a step the order has left, a hold, or an undo the order no longer allows
  const reasonOf = (action: OrderAction) => {
    if (disabled) return 'The order is not on this step.';
    if (order.onHold) return 'Lift the hold first.';
    if (!order.availableActions.includes(action)) return 'This step cannot be undone now.';
    return undefined;
  };

  const run = (action: OrderAction, config: OrderActionConfig, label: string) => {
    // A shipped order names where it waits for its courier, and picks left unverified do not go out, so staff say
    // what becomes of each before packing ends; an order with packages also checks every package is sealed
    if (action === stockAction && (packaged || unverified.length > 0 || order.shipmentStatus !== null)) {
      packingDialog.open();
      return;
    }
    // Asks where each packaging material goes before the packages holding it are deleted
    if (action === 'UNDO_PICK_LIST' && hasMaterial) {
      undoPickListDialog.open();
      return;
    }
    // Asks where the packed stock waits while packing is open again
    if (action === 'UNDO_PACKING') {
      undoPackingDialog.open();
      return;
    }
    const advance = () => {
      if (action === 'UNDO_PICK_LIST') return undoPickListMutation.mutateAsync({ id: order.id });
      // A shipped order moves through its delivery; an order nobody ships through its own status
      if (config.shipmentStatus && (order.shipmentStatus !== null || !config.status)) {
        return deliveryMutation.mutateAsync({ id: order.id, shipmentStatus: config.shipmentStatus });
      }
      return config.status ? statusMutation.mutateAsync({ id: order.id, status: config.status }) : Promise.resolve();
    };
    void confirm({
      title: `${label}?`,
      description: describe(action, config),
      confirmLabel: label,
      variant: config.tone === 'destructive' ? 'destructive' : undefined,
      onConfirm: advance,
    });
  };

  // An order nobody ships is handed to the customer as its packing ends, so that is what the button says
  const labelOf = (action: OrderAction, config: OrderActionConfig) =>
    action === 'HAND_OVER' && order.shipmentStatus === null ? 'Complete Packing' : config.label;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Dialog
        handle={packingDialog}
        icon={PackageCheck}
        title="Complete Packing"
        description={
          packaged
            ? unverified.length === 0
              ? 'Everything is in a package. The packed stock stays in stock, held for the order, until the order is handed over.'
              : `${fmt.number(packing.packed).primary} of ${fmt.number(packing.total).primary} is in a package. What is not packed below does not go out, and the order becomes partially fulfilled. Each goes back to stock unless you mark it damaged.`
            : unverified.length === 0
              ? 'All picks are verified. The packed stock stays in stock, held for the order, until the order is handed over.'
              : `${progress.verified} of ${progress.total} picks are verified. The picks below do not go out, and the order becomes partially fulfilled. Each goes back to stock unless you mark it damaged.`
        }
        content={(close) => (
          <CompleteOrderPackingDialog
            order={order}
            unverified={unverified}
            packaged={packaged}
            openPackages={openPackages}
            packages={packages}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={undoPickListDialog}
        icon={Undo2}
        title="Back to Unfulfilled"
        description="The order moves back to Unfulfilled. Its packages are deleted and the stock set aside for it is freed. Say where each packaging material in its packages goes."
        content={(close) => (
          <UndoOrderPickListDialog orderId={order.id} packages={packages} onSuccess={close} onCancel={close} />
        )}
      />
      <Dialog
        handle={undoPackingDialog}
        icon={PackageOpen}
        title="Reopen Packing"
        description="The order moves back to Packing in progress. Its packages keep what they hold and can be reopened one by one. Choose where the packed stock waits."
        content={(close) => <UndoOrderPackingDialog orderId={order.id} onSuccess={close} onCancel={close} />}
      />
      {actions.map(({ action, config }) => (
        <Button
          key={action}
          size="sm"
          variant={TONE_VARIANTS[config.tone]}
          className={config.tone === 'destructive' ? 'text-destructive-ink' : undefined}
          permission={config.permission ?? SITE_ORDERS.edit}
          disabled={
            (isUndo(action) ? disabled || !order.availableActions.includes(action) : isInactive) ||
            isPending ||
            blocked[action] !== undefined ||
            (action === stockAction && (pickListQuery.isLoading || isUnverified)) ||
            (action === 'UNDO_PICK_LIST' && pickListQuery.isLoading)
          }
          disabledTip={isUndo(action) ? reasonOf(action) : blocked[action]}
          onClick={() => run(action, config, labelOf(action, config))}
        >
          {labelOf(action, config)}
        </Button>
      ))}
    </div>
  );
};
