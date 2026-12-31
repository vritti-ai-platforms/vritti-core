import { useFeaturePaths } from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Ban, CalendarClock, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  type PurchaseOrderDetail,
  type PurchaseOrderItemData,
  type PurchaseOrderScheduleLine,
  type PurchaseOrderStatus,
  PurchaseOrderStatusValues,
  purchaseOrderStatusConfig,
} from '@/schemas/purchase-orders';
import { purchaseOrdersPath, purchasePath } from '@/utils/featurePaths';
import type { PurchaseOrdersBinding } from '../../bindings';
import { OTHER_GROUP_ORDER_TIP } from '../../otherGroup';

const CANCELLABLE_STATUSES: PurchaseOrderStatus[] = [
  PurchaseOrderStatusValues.PENDING_APPROVAL,
  PurchaseOrderStatusValues.APPROVED,
  PurchaseOrderStatusValues.SENT,
  PurchaseOrderStatusValues.CONFIRMED,
];

// Explains why a schedule line cannot come off the order, or nothing while it can
function removeBlockedReason(purchaseOrder: PurchaseOrderDetail): string | undefined {
  if (!purchaseOrder.isCallersGroup) return OTHER_GROUP_ORDER_TIP;
  if (purchaseOrder.status === PurchaseOrderStatusValues.DRAFT) return undefined;
  return purchaseOrder.supplyingSiteId === null
    ? 'Only a draft order can lose schedule lines; mark the delivery completed on the line instead.'
    : 'Only a draft order can lose schedule lines; cancel what is still open instead.';
}

// Explains why what a schedule line has open cannot be cancelled, or nothing while it can
function cancelBlockedReason(
  purchaseOrder: PurchaseOrderDetail,
  scheduleLine: PurchaseOrderScheduleLine,
): string | undefined {
  if (!purchaseOrder.isCallersGroup) return OTHER_GROUP_ORDER_TIP;
  if (purchaseOrder.status === PurchaseOrderStatusValues.DRAFT) {
    return 'A draft order has nothing to cancel yet; remove the schedule line instead.';
  }
  if (!CANCELLABLE_STATUSES.includes(purchaseOrder.status)) {
    const statusLabel = purchaseOrderStatusConfig[purchaseOrder.status].label.toLowerCase();
    return `This order is ${statusLabel}, so nothing on it can be cancelled.`;
  }
  if (scheduleLine.duePrimaryQty <= scheduleLine.receivedPrimaryQty) {
    return 'Everything due on this schedule line is received, so nothing is left to cancel.';
  }
  return undefined;
}

interface ScheduleLinesDialogProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
  line: PurchaseOrderItemData;
  // Whether this line is the order's only one, so taking off its last schedule line deletes the draft
  isOnlyLine: boolean;
}

// The delivery dates of one PO line: the purchase each orders for (none for a line added by hand), when that purchase
// needs it and what of the line's receipts and invoices fill it, earliest date first. A draft's schedule lines come off
// it, returning their quantity to their purchase; on an order to one of our own sites past its draft, what is still open
// is cancelled instead
export const ScheduleLinesDialog: React.FC<ScheduleLinesDialogProps> = ({
  binding,
  purchaseOrder,
  line,
  isOnlyLine,
}) => {
  const { permissions } = binding;
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const scheduleLinesQuery = binding.useScheduleLines(purchaseOrder.id, line.id);
  const removeMutation = binding.useRemoveScheduleLine();
  const cancelMutation = binding.useCancelScheduleLine();
  const scheduleLines = scheduleLinesQuery.data ?? [];
  const removesDraft = isOnlyLine && scheduleLines.length === 1;
  const unit = line.primaryUomSymbol;

  const columns = useMemo<ColumnDef<PurchaseOrderScheduleLine>[]>(
    () => [
      {
        accessorKey: 'purchaseNumber',
        header: 'Purchase',
        size: 140,
        meta: { grow: true },
        cell: ({ row }) => {
          const { purchaseId, purchaseNumber } = row.original;
          if (purchaseId === null || purchaseNumber === null) {
            return <span className="text-muted-foreground">Manual</span>;
          }
          const path = purchasePath(featurePaths, { id: purchaseId, purchaseNumber });
          if (!path) return <StringCell value={purchaseNumber} mono />;
          return (
            <Button variant="link" size="xs" className="h-auto p-0 font-mono" onClick={() => navigate(path)}>
              {purchaseNumber}
            </Button>
          );
        },
      },
      {
        accessorKey: 'neededBy',
        header: 'Needed By',
        size: 110,
        cell: ({ row }) => <DateCell value={row.original.neededBy} />,
      },
      {
        accessorKey: 'deliveryDate',
        header: 'Delivery',
        size: 110,
        cell: ({ row }) => <DateCell value={row.original.deliveryDate} />,
      },
      {
        accessorKey: 'primaryUomQty',
        header: `Ordered (${unit})`,
        size: 110,
        cell: ({ row }) => <NumberCell value={row.original.primaryUomQty} />,
      },
      {
        accessorKey: 'cancelledPrimaryQty',
        header: `Cancelled (${unit})`,
        size: 110,
        cell: ({ row }) => <NumberCell value={row.original.cancelledPrimaryQty} />,
      },
      {
        accessorKey: 'duePrimaryQty',
        header: `Due (${unit})`,
        size: 100,
        cell: ({ row }) => <NumberCell value={row.original.duePrimaryQty} />,
      },
      {
        accessorKey: 'receivedPrimaryQty',
        header: `Received (${unit})`,
        size: 110,
        cell: ({ row }) => <NumberCell value={row.original.receivedPrimaryQty} />,
      },
      {
        accessorKey: 'invoicedPrimaryQty',
        header: `Invoiced (${unit})`,
        size: 110,
        cell: ({ row }) => <NumberCell value={row.original.invoicedPrimaryQty} />,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const ref = { id: purchaseOrder.id, itemId: line.id, scheduleLineId: row.original.id };
          const purchaseLabel = row.original.purchaseNumber ?? 'its purchase';
          const removeReason = removeBlockedReason(purchaseOrder);
          const cancelReason = cancelBlockedReason(purchaseOrder, row.original);
          return (
            <RowActions
              actions={[
                {
                  id: 'remove',
                  icon: Trash2,
                  label: 'Remove',
                  variant: 'destructive',
                  hidden: binding.receiveOnly,
                  permission: permissions.edit,
                  disabled: removeReason !== undefined,
                  disabledTip: removeReason,
                  confirm: {
                    title: 'Remove this schedule line?',
                    description: removesDraft
                      ? `It is the last one on ${purchaseOrder.poNumber}, so the draft is deleted; its quantity is ready to order again on ${purchaseLabel}.`
                      : `Its quantity comes off ${purchaseOrder.poNumber} and is ready to order again on ${purchaseLabel}.`,
                    confirmLabel: 'Remove',
                    variant: 'destructive',
                  },
                  onClick: () =>
                    removeMutation.mutateAsync(ref, {
                      onSuccess: () => {
                        const listPath = removesDraft ? purchaseOrdersPath(featurePaths) : undefined;
                        if (listPath) navigate(listPath);
                      },
                    }),
                },
                {
                  id: 'cancel',
                  icon: Ban,
                  label: 'Cancel Open Quantity',
                  variant: 'destructive',
                  hidden: binding.receiveOnly || purchaseOrder.supplyingSiteId === null,
                  permission: permissions.cancel,
                  disabled: cancelReason !== undefined,
                  disabledTip: cancelReason,
                  confirm: {
                    title: 'Cancel what is still open?',
                    description: `What ${purchaseOrder.poNumber} has not received of this schedule line is cancelled and is ready to order again on ${purchaseLabel}.`,
                    confirmLabel: 'Cancel Open Quantity',
                    variant: 'destructive',
                  },
                  onClick: () => cancelMutation.mutateAsync(ref),
                },
              ]}
            />
          );
        },
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [
      navigate,
      featurePaths,
      unit,
      purchaseOrder,
      line.id,
      permissions.edit,
      permissions.cancel,
      removesDraft,
      binding.receiveOnly,
      cancelMutation.mutateAsync,
      removeMutation.mutateAsync,
    ],
  );

  const scheduleLinesTable = useDataTable({
    columns,
    query: { data: { result: scheduleLines, count: scheduleLines.length }, isLoading: scheduleLinesQuery.isLoading },
    slug: 'commerce-purchase-order-schedule-lines',
    label: 'schedule line',
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <DataTable
      table={scheduleLinesTable}
      mode="compact"
      permission={permissions.view}
      emptyStateConfig={{
        icon: CalendarClock,
        title: 'No schedule lines',
        description: 'This line has no delivery dates scheduled.',
      }}
    />
  );
};
