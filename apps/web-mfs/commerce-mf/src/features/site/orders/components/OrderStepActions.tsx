import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { PackageCheck } from 'lucide-react';
import type React from 'react';
import { useOrderPickList, useUpdateOrderShipmentStatus, useUpdateOrderStatus } from '@/hooks/site/orders';
import {
  type OrderAction,
  type OrderData,
  orderPackingProgress,
  orderPickProgress,
  unpackedOrderPicks,
  unverifiedOrderPicks,
} from '@/schemas/orders';
import { CompleteOrderPackingDialog } from '../forms/packing/CompleteOrderPackingDialog';
import { ORDER_STEP_ACTIONS, type OrderActionConfig } from './order-flow';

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
  const isPending = statusMutation.isPending || deliveryMutation.isPending;
  // Packing ends when a shipped order is marked packed, and when an order nobody ships is handed over
  const stockAction: OrderAction = order.shipmentStatus === null ? 'HAND_OVER' : 'MARK_PACKED';
  const takesStock = order.availableActions.includes(stockAction);
  const pickListQuery = useOrderPickList(takesStock ? order.id : null);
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
  const allowed = disabled ? [] : order.availableActions.filter((action) => only.includes(action));
  const fits = (action: OrderAction) => action !== (order.shipmentStatus === null ? 'MARK_PACKED' : 'HAND_OVER');
  const isInactive = allowed.length === 0;
  const actions = (isInactive ? only.filter(fits) : allowed)
    .flatMap((action) => {
      const config = ORDER_STEP_ACTIONS[action];
      return config ? [{ action, config }] : [];
    })
    .sort((a, b) => TONE_ORDER.indexOf(a.config.tone) - TONE_ORDER.indexOf(b.config.tone));

  const run = (action: OrderAction, config: OrderActionConfig, label: string) => {
    // A shipped order names where it waits for its courier, and picks left unverified do not go out, so staff say
    // what becomes of each before packing ends; an order with packages also checks every package is sealed
    if (action === stockAction && (packaged || unverified.length > 0 || order.shipmentStatus !== null)) {
      packingDialog.open();
      return;
    }
    // A shipped order moves through its delivery; an order nobody ships through its own status
    const advance = () => {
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
      {actions.map(({ action, config }) => (
        <Button
          key={action}
          size="sm"
          variant={TONE_VARIANTS[config.tone]}
          className={config.tone === 'destructive' ? 'text-destructive-ink' : undefined}
          permission={SITE_ORDERS.edit}
          disabled={
            isInactive ||
            isPending ||
            blocked[action] !== undefined ||
            (action === stockAction && (pickListQuery.isLoading || isUnverified))
          }
          disabledTip={blocked[action]}
          onClick={() => run(action, config, labelOf(action, config))}
        >
          {labelOf(action, config)}
        </Button>
      ))}
    </div>
  );
};
