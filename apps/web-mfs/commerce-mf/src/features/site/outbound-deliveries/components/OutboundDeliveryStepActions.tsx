import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { PackageCheck, PackageOpen, Undo2 } from 'lucide-react';
import type React from 'react';
import {
  useOutboundDeliveryPickList,
  useUndoOutboundDeliveryPickList,
  useUpdateOutboundDeliveryShipmentStatus,
  useUpdateOutboundDeliveryStatus,
} from '@/hooks/site/outbound-deliveries';
import {
  type OutboundDeliveryAction,
  type OutboundDeliveryData,
  outboundDeliveryPackingProgress,
  outboundDeliveryPickProgress,
  unpackedOutboundDeliveryPicks,
  unverifiedOutboundDeliveryPicks,
} from '@/schemas/outbound-deliveries';
import { CompleteOutboundDeliveryPackingDialog } from '../forms/packing/CompleteOutboundDeliveryPackingDialog';
import { UndoOutboundDeliveryPackingDialog } from '../forms/UndoOutboundDeliveryPackingDialog';
import { UndoOutboundDeliveryPickListDialog } from '../forms/UndoOutboundDeliveryPickListDialog';
import {
  OUTBOUND_DELIVERY_STEP_ACTIONS,
  OUTBOUND_DELIVERY_UNDO_ACTIONS,
  type OutboundDeliveryActionConfig,
} from './outbound-delivery-flow';

const TONE_ORDER: OutboundDeliveryActionConfig['tone'][] = ['destructive', 'secondary', 'primary'];
const TONE_VARIANTS = { primary: 'default', secondary: 'outline', destructive: 'outline' } as const;

interface OutboundDeliveryStepActionsProps {
  delivery: OutboundDeliveryData;
  // The actions this view offers, of those the delivery allows now
  only: OutboundDeliveryAction[];
  // True on a step the delivery has left; its actions are shown, but cannot be pressed
  disabled?: boolean;
  // Actions the delivery cannot take yet, each with why
  blocked?: Partial<Record<OutboundDeliveryAction, string>>;
}

// The steps the delivery offers now, as buttons: the step forward last and filled, side steps before it. Each is
// confirmed, then moves the delivery status or the shipment status — the other follows on the server
export const OutboundDeliveryStepActions: React.FC<OutboundDeliveryStepActionsProps> = ({
  delivery,
  only,
  disabled = false,
  blocked = {},
}) => {
  const confirm = useConfirm();
  const fmt = useFormatters();
  const statusMutation = useUpdateOutboundDeliveryStatus();
  const deliveryMutation = useUpdateOutboundDeliveryShipmentStatus();
  const undoPickListMutation = useUndoOutboundDeliveryPickList();
  const isPending = statusMutation.isPending || deliveryMutation.isPending || undoPickListMutation.isPending;
  // Packing ends when a shipped delivery is marked packed, and when an delivery nobody ships is handed over
  const stockAction: OutboundDeliveryAction = delivery.shipmentStatus === null ? 'HAND_OVER' : 'MARK_PACKED';
  const takesStock = delivery.availableActions.includes(stockAction);
  // Going back to Waiting deletes the packages, so it reads them to ask where their packaging material goes
  const canUndoPickList = delivery.availableActions.includes('UNDO_PICK_LIST');
  const pickListQuery = useOutboundDeliveryPickList(takesStock || canUndoPickList ? delivery.id : null);
  const shortLines = (pickListQuery.data?.lines ?? []).filter((line) => line.allocatedQuantity < line.quantity);

  // Only verified picks leave the shelf, so packing can end once one is verified; the rest stays behind. An delivery packed
  // into packages sends what its packages hold, so there a pick counts by how much of it is packed
  const lines = pickListQuery.data?.lines ?? [];
  const packages = pickListQuery.data?.packages ?? [];
  const packaged = packages.length > 0;
  const openPackages = packages.filter((pkg) => !pkg.sealedAt);
  const progress = outboundDeliveryPickProgress(lines);
  const packing = outboundDeliveryPackingProgress(lines);
  const unverified = packaged ? unpackedOutboundDeliveryPicks(lines) : unverifiedOutboundDeliveryPicks(lines);
  const packingDialog = useDialog();
  const isUnverified = packaged ? packing.packed === 0 : progress.total > 0 && progress.verified === 0;
  const hasMaterial = packages.some((pkg) => pkg.materials.length > 0);
  const undoPickListDialog = useDialog();
  const undoPackingDialog = useDialog();

  // What the confirmation says: the lines stock does not cover, so staff know the delivery goes out short
  const describe = (action: OutboundDeliveryAction, config: OutboundDeliveryActionConfig) => {
    if (action !== stockAction) return config.description;
    if (shortLines.length === 0) return config.description;
    const short = shortLines.map((line) => `${line.name}: ${line.allocatedQuantity} of ${line.quantity}`).join(', ');
    return `Not enough stock for ${short}. Only what is in stock is sent; the rest is left off this outbound delivery.`;
  };

  // What the view offers now; when the delivery allows none of it (a step it has left, a cancelled delivery) the view's own
  // step is still shown, disabled, rather than an empty toolbar. Packing ends one way for a shipped delivery and another
  // for one nobody ships, so only the way that fits this delivery is shown
  const isUndo = (action: OutboundDeliveryAction) => OUTBOUND_DELIVERY_UNDO_ACTIONS.includes(action);
  const allowed = disabled
    ? []
    : delivery.availableActions.filter((action) => only.includes(action) && !isUndo(action));
  const fits = (action: OutboundDeliveryAction) =>
    action !== (delivery.shipmentStatus === null ? 'MARK_PACKED' : 'HAND_OVER');
  const isInactive = allowed.length === 0;
  // An undo shows on its step whether or not the delivery allows it now, so staff see why it cannot run
  const undoable = only.filter(isUndo);
  const actions = [...(isInactive ? only.filter((action) => fits(action) && !isUndo(action)) : allowed), ...undoable]
    .flatMap((action) => {
      return [{ action, config: OUTBOUND_DELIVERY_STEP_ACTIONS[action] }];
    })
    .sort((a, b) => TONE_ORDER.indexOf(a.config.tone) - TONE_ORDER.indexOf(b.config.tone));

  // Explains a disabled undo: a step the delivery has left, a hold, or an undo the delivery no longer allows
  const reasonOf = (action: OutboundDeliveryAction) => {
    if (disabled) return 'The outbound delivery is not on this step.';
    if (delivery.onHold) return 'Lift the hold first.';
    if (!delivery.availableActions.includes(action)) return 'This step cannot be undone now.';
    return undefined;
  };

  const run = (action: OutboundDeliveryAction, config: OutboundDeliveryActionConfig, label: string) => {
    // A shipped delivery names where it waits for its courier, and picks left unverified do not go out, so staff say
    // what becomes of each before packing ends; an delivery with packages also checks every package is sealed
    if (action === stockAction && (packaged || unverified.length > 0 || delivery.shipmentStatus !== null)) {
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
      if (action === 'UNDO_PICK_LIST') return undoPickListMutation.mutateAsync({ id: delivery.id });
      // A shipped delivery moves through its delivery; an delivery nobody ships through its own status
      if (config.shipmentStatus && (delivery.shipmentStatus !== null || !config.status)) {
        return deliveryMutation.mutateAsync({ id: delivery.id, shipmentStatus: config.shipmentStatus });
      }
      return config.status ? statusMutation.mutateAsync({ id: delivery.id, status: config.status }) : Promise.resolve();
    };
    void confirm({
      title: `${label}?`,
      description: describe(action, config),
      confirmLabel: label,
      variant: config.tone === 'destructive' ? 'destructive' : undefined,
      onConfirm: advance,
    });
  };

  // An delivery nobody ships is handed to the customer as its packing ends, so that is what the button says
  const labelOf = (action: OutboundDeliveryAction, config: OutboundDeliveryActionConfig) =>
    action === 'HAND_OVER' && delivery.shipmentStatus === null ? 'Complete Packing' : config.label;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <Dialog
        handle={packingDialog}
        icon={PackageCheck}
        title="Complete Packing"
        description={
          packaged
            ? unverified.length === 0
              ? 'Everything is in a package. The packed stock stays in stock, held for the outbound delivery, until it is handed over.'
              : `${fmt.number(packing.packed).primary} of ${fmt.number(packing.total).primary} is in a package. What is not packed below does not go out. Each goes back to stock unless you mark it damaged.`
            : unverified.length === 0
              ? 'All picks are verified. The packed stock stays in stock, held for the outbound delivery, until it is handed over.'
              : `${progress.verified} of ${progress.total} picks are verified. The picks below do not go out. Each goes back to stock unless you mark it damaged.`
        }
        content={(close) => (
          <CompleteOutboundDeliveryPackingDialog
            delivery={delivery}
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
        title="Back to Waiting"
        description="The outbound delivery moves back to Waiting. Its packages are deleted and the stock set aside for it is freed. Say where each packaging material in its packages goes."
        content={(close) => (
          <UndoOutboundDeliveryPickListDialog
            deliveryId={delivery.id}
            packages={packages}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={undoPackingDialog}
        icon={PackageOpen}
        title="Reopen Packing"
        description="The outbound delivery moves back to Packing. Its packages keep what they hold and can be reopened one by one. Choose where the packed stock waits."
        content={(close) => (
          <UndoOutboundDeliveryPackingDialog deliveryId={delivery.id} onSuccess={close} onCancel={close} />
        )}
      />
      {actions.map(({ action, config }) => (
        <Button
          key={action}
          size="sm"
          variant={TONE_VARIANTS[config.tone]}
          className={config.tone === 'destructive' ? 'text-destructive-ink' : undefined}
          permission={config.permission ?? SITE_OUTBOUND_DELIVERIES.edit}
          disabled={
            (isUndo(action) ? disabled || !delivery.availableActions.includes(action) : isInactive) ||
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
