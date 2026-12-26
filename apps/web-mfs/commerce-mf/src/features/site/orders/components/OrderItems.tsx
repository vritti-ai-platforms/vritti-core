import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Button } from '@vritti/quantum-ui/Button';
import { Card, CardContent } from '@vritti/quantum-ui/Card';
import {
  type ColumnDef,
  DataTable,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { ListTree, Package, Pencil, Plus, ReceiptText, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useRemoveOrderItem } from '@/hooks/site/orders';
import type { OrderDetail, OrderItemData } from '@/schemas/orders';
import { OrderAmount } from '../components/OrderAmount';
import { OrderAmountBreakdown } from '../components/OrderAmountBreakdown';
import { OrderItemPrices } from '../components/OrderItemPrices';
import { ORDER_EDIT_LOCK_TIPS } from '../components/order-edit-locks';
import { AddOrderItemDialog } from '../forms/items/AddOrderItemDialog';
import { EditOrderItemDialog } from '../forms/items/EditOrderItemDialog';
import { OrderChargesDialog } from '../forms/items/OrderChargesDialog';

interface OrderItemsProps {
  order: OrderDetail;
  // Shown in the table's toolbar beside Charges and Add Items
  actions?: React.ReactNode;
}

// What was ordered: each line with its quantity, how much of it went out or was cancelled, its amounts, and how the
// total is made up. On an order staff took, its items, delivery charge and discount are changed here until packing starts
export const OrderItems = ({ order, actions }: OrderItemsProps) => {
  const addDialog = useDialog();
  const chargesDialog = useDialog();
  const removeMutation = useRemoveOrderItem();
  const itemsLockTip = order.itemsLock ? ORDER_EDIT_LOCK_TIPS[order.itemsLock] : undefined;
  const chargesLockTip = order.chargesLock ? ORDER_EDIT_LOCK_TIPS[order.chargesLock] : undefined;

  const columns = useMemo<ColumnDef<OrderItemData>[]>(() => {
    const amount = (minor: string) => (
      <span className="font-mono">
        <OrderAmount minor={minor} currencyCode={order.currencyCode} />
      </span>
    );
    return [
      {
        accessorKey: 'name',
        header: 'Item',
        cell: ({ row }) => (
          <div>
            {/* Copied when the line was added, so it reads as it did then */}
            <span className="font-medium">{row.original.name}</span>
            {row.original.code && (
              <StringCell value={row.original.code} mono className="text-muted-foreground text-xs" />
            )}
            {row.original.notes && <p className="mt-0.5 text-muted-foreground text-xs">{row.original.notes}</p>}
          </div>
        ),
      },
      { accessorKey: 'quantity', header: 'Qty', cell: ({ row }) => <NumberCell value={row.original.quantity} /> },
      {
        accessorKey: 'deliveredQuantity',
        header: 'Delivered',
        cell: ({ row }) => <NumberCell value={row.original.deliveredQuantity} />,
      },
      {
        accessorKey: 'cancelledQuantity',
        header: 'Cancelled',
        cell: ({ row }) => <NumberCell value={row.original.cancelledQuantity} />,
      },
      { accessorKey: 'unitPrice', header: 'Unit Price', cell: ({ row }) => amount(row.original.unitPrice) },
      { accessorKey: 'taxAmount', header: 'Tax', cell: ({ row }) => amount(row.original.taxAmount) },
      { accessorKey: 'total', header: 'Total', cell: ({ row }) => amount(row.original.total) },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'prices',
                icon: ListTree,
                label: 'View Price',
                permission: SITE_ORDERS.view,
                disabled: row.original.prices.length === 0,
                disabledTip: 'This line was priced by hand',
                dialog: {
                  title: `Price of "${row.original.name}"`,
                  description: 'How the price was worked out when the order was placed.',
                  content: () => <OrderItemPrices line={row.original} currencyCode={order.currencyCode} />,
                },
              },
              {
                id: 'edit',
                icon: Pencil,
                label: 'Edit',
                permission: SITE_ORDERS.edit,
                disabled: order.itemsLock !== null,
                disabledTip: itemsLockTip,
                dialog: {
                  title: `Edit "${row.original.name}"`,
                  description: 'Change how many are ordered, the unit price and the tax rate.',
                  content: (close) => (
                    <EditOrderItemDialog order={order} line={row.original} onSuccess={close} onCancel={close} />
                  ),
                },
              },
              {
                id: 'remove',
                icon: Trash2,
                label: 'Remove',
                variant: 'destructive',
                permission: SITE_ORDERS.edit,
                disabled: order.itemsLock !== null,
                disabledTip: itemsLockTip,
                confirm: {
                  title: `Remove "${row.original.name}"?`,
                  description: `${row.original.name} comes off ${order.orderNumber} and its total is worked out again.`,
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                },
                onClick: () => removeMutation.mutateAsync({ id: order.id, itemId: row.original.id }),
              },
            ]}
          />
        ),
      },
    ];
  }, [order, itemsLockTip, removeMutation.mutateAsync]);

  const itemsTable = useDataTable({
    columns,
    query: { data: { result: order.items, count: order.items.length } },
    slug: 'commerce-site-order-items',
    label: 'item',
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <div className="flex flex-col gap-4">
      <DataTable
        table={itemsTable}
        mode="stepper"
        toolbarActions={{
          actions: (
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                size="sm"
                variant="outline"
                permission={SITE_ORDERS.edit}
                disabled={order.chargesLock !== null}
                disabledTip={chargesLockTip}
                startAdornment={<ReceiptText className="size-4" />}
                onClick={chargesDialog.open}
              >
                Charges
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={SITE_ORDERS.edit}
                disabled={order.itemsLock !== null}
                disabledTip={itemsLockTip}
                startAdornment={<Plus className="size-4" />}
                onClick={addDialog.open}
              >
                Add Items
              </Button>
              {actions}
            </div>
          ),
        }}
        permission={SITE_ORDERS.view}
        emptyStateConfig={{
          icon: Package,
          title: 'No items',
          description: 'Add the items the customer ordered.',
        }}
      />

      <div className="flex justify-end">
        <Card className="w-full max-w-sm">
          <CardContent className="pt-6">
            <OrderAmountBreakdown order={order} />
          </CardContent>
        </Card>
      </div>

      <Dialog
        handle={addDialog}
        icon={Plus}
        title={`Add Items to ${order.orderNumber}`}
        description="Pick the items this site carries, then how many of each and at what price."
        className="max-w-3xl"
        content={(close) => <AddOrderItemDialog order={order} onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={chargesDialog}
        icon={ReceiptText}
        title={`Charges of ${order.orderNumber}`}
        description="What the order charges for delivery and takes off as a discount."
        content={(close) => <OrderChargesDialog order={order} onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
