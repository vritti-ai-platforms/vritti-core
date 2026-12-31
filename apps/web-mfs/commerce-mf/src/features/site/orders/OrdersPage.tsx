import { useQueryClient } from '@tanstack/react-query';
import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  DateTimeCell,
  getSelectionColumn,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Eye, Plus, ShoppingCart } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { OUTBOUND_DELIVERY_STEP } from '@/components/outbound-deliveries/outbound-delivery-labels';
import { ORDERS_TABLE_KEY, useOrdersTable } from '@/hooks/site/orders';
import type { OrderRow } from '@/schemas/orders';
import { OrderAmount } from './components/OrderAmount';
import { OrderStatusBadges } from './components/OrderStatusBadges';
import { orderExport } from './components/order-export';
import { ORDER_CHANNEL_LABELS, ORDER_STATUS, ORDER_TYPE_LABELS } from './components/order-labels';
import { CreateOrderDialog } from './forms/CreateOrderDialog';

const TYPE_OPTIONS = Object.entries(ORDER_TYPE_LABELS).map(([value, label]) => ({ value, label }));
const CHANNEL_OPTIONS = Object.entries(ORDER_CHANNEL_LABELS).map(([value, label]) => ({ value, label }));
const STATUS_OPTIONS = Object.entries(ORDER_STATUS).map(([value, { label }]) => ({ value, label }));

export const OrdersPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const ordersTableQuery = useOrdersTable();
  const addDialog = useDialog();
  const fmt = useFormatters();
  const exportConfig = useMemo(() => orderExport(fmt), [fmt]);

  const columns = useMemo<ColumnDef<OrderRow>[]>(
    () => [
      getSelectionColumn<OrderRow>(),
      {
        accessorKey: 'orderNumber',
        header: 'Order #',
        cell: ({ row }) => <StringCell value={row.original.orderNumber} mono className="font-medium" />,
        enableSorting: true,
      },
      {
        accessorKey: 'type',
        header: 'Type',
        cell: ({ row }) => <Badge variant="outline">{ORDER_TYPE_LABELS[row.original.type]}</Badge>,
      },
      {
        accessorKey: 'channel',
        header: 'Channel',
        cell: ({ row }) => ORDER_CHANNEL_LABELS[row.original.channel],
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <OrderStatusBadges order={row.original} show={['status']} />,
      },
      {
        id: 'deliveryStep',
        header: 'Outbound Delivery',
        cell: ({ row }) => {
          const step = row.original.deliveryStep;
          if (!step) return <StringCell value={null} />;
          return <Badge variant={OUTBOUND_DELIVERY_STEP[step].variant}>{OUTBOUND_DELIVERY_STEP[step].label}</Badge>;
        },
        enableSorting: false,
      },
      {
        accessorKey: 'paymentStatus',
        header: 'Payment',
        cell: ({ row }) => <OrderStatusBadges order={row.original} show={['payment']} />,
      },
      {
        accessorKey: 'customerName',
        header: 'Customer',
        cell: ({ row }) => <StringCell value={row.original.customerName} />,
        enableSorting: true,
      },
      {
        accessorKey: 'totalAmount',
        header: 'Total',
        cell: ({ row }) => (
          <span className="font-mono">
            <OrderAmount minor={row.original.totalAmount} currencyCode={row.original.currencyCode} />
          </span>
        ),
      },
      {
        accessorKey: 'placedAt',
        header: 'Placed At',
        cell: ({ row }) => <DateTimeCell value={row.original.placedAt} />,
        enableSorting: true,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'view',
                icon: Eye,
                label: 'View',
                onClick: () => navigate(buildSlug(row.original.orderNumber, row.original.id)),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [navigate],
  );

  const ordersTable = useDataTable({
    columns,
    slug: 'commerce-site-orders',
    label: 'order',
    query: ordersTableQuery,
    enableRowSelection: true,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: ORDERS_TABLE_KEY }),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Orders" description="View and manage customer orders" />

      <DataTable
        table={ordersTable}
        searchConfig={{
          columns: [
            { id: 'orderNumber', label: 'Order #' },
            { id: 'customerName', label: 'Customer' },
          ],
          searchAll: true,
        }}
        contextBar={
          <>
            <SelectFilter name="type" label="Type" options={TYPE_OPTIONS} placeholder="All" mode="context" />
            <SelectFilter
              name="status"
              label="Status"
              multiple
              options={STATUS_OPTIONS}
              placeholder="All"
              mode="context"
            />
          </>
        }
        filters={[<SelectFilter key="channel" name="channel" label="Channel" options={CHANNEL_OPTIONS} />]}
        importExport={exportConfig}
        toolbarActions={{
          actions: (
            <Button shortcut="n" size="sm" permission={SITE_ORDERS.add} onClick={addDialog.open}>
              <Plus className="mr-2 size-4" />
              New Order
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: ShoppingCart,
          title: 'No orders',
          description: 'Orders will appear here once they are placed.',
          action: (
            <Button permission={SITE_ORDERS.add} onClick={addDialog.open}>
              <Plus className="mr-2 size-4" />
              New Order
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={ShoppingCart}
        title="New Order"
        description="Take an order for a customer. Add its items on the order once it is created."
        content={(close) => (
          <CreateOrderDialog
            onSuccess={(order) => {
              close();
              navigate(buildSlug(order.orderNumber, order.id));
            }}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
