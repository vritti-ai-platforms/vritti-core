import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import { useFeaturePaths } from '@vritti/platform-ui';
import {
  type ColumnDef,
  DataTable,
  DateTimeCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { FileText, Truck, Undo2 } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useOrderDeliveries } from '@/hooks/site/orders';
import type { OrderDelivery, OrderDetail } from '@/schemas/orders';
import { customerBillingPath } from '@/utils/featurePaths';
import { TakeBackDeliveryDialog } from '../forms/TakeBackDeliveryDialog';

interface OrderDeliveriesProps {
  order: OrderDetail;
}

// The hand-overs the order left in, each with the customer invoice it was billed on
export const OrderDeliveries = ({ order }: OrderDeliveriesProps) => {
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const deliveriesQuery = useOrderDeliveries(order.id);
  const unbilledTip =
    order.b2b && !order.b2b.invoiceExpected
      ? 'A transfer within one tax registration is not billed'
      : 'No invoice was raised for this delivery';

  const columns = useMemo<ColumnDef<OrderDelivery>[]>(
    () => [
      {
        accessorKey: 'deliveryNumber',
        header: 'Delivery #',
        cell: ({ row }) => <StringCell value={row.original.deliveryNumber} mono />,
      },
      {
        accessorKey: 'handedOverAt',
        header: 'Handed Over At',
        cell: ({ row }) => <DateTimeCell value={row.original.handedOverAt} />,
      },
      {
        id: 'carrier',
        header: 'Carried By',
        cell: ({ row }) => (row.original.logisticsShipmentId ? 'Courier' : 'Our staff'),
      },
      {
        id: 'transportDocument',
        header: 'Transport Document',
        cell: ({ row }) => <StringCell value={row.original.transportDocument?.number} mono />,
      },
      {
        id: 'invoice',
        header: 'Invoice',
        cell: ({ row }) => <StringCell value={row.original.invoice?.invoiceNumber} mono />,
      },
      {
        accessorKey: 'reversedAt',
        header: 'Taken Back At',
        cell: ({ row }) => <DateTimeCell value={row.original.reversedAt} />,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const { invoice } = row.original;
          const invoicePath = invoice ? customerBillingPath(featurePaths, invoice) : undefined;
          return (
            <RowActions
              actions={[
                {
                  id: 'invoice',
                  icon: FileText,
                  label: 'View Invoice',
                  disabled: !invoicePath,
                  disabledTip: invoice ? 'Customer invoices are not open to you' : unbilledTip,
                  onClick: () => invoicePath && navigate(invoicePath),
                },
                ...(order.b2b
                  ? [
                      {
                        id: 'take-back',
                        icon: Undo2,
                        label: 'Take Back',
                        variant: 'destructive' as const,
                        permission: SITE_ORDERS.edit,
                        disabled: row.original.reversedAt !== null,
                        disabledTip: 'Already taken back',
                        dialog: {
                          title: `Take Back ${row.original.deliveryNumber}`,
                          description:
                            'Its stock comes back here at the cost it left at, the receiving site’s delivery is cancelled, any invoice is credited in full and the order ships it again. Not possible once the receiving site has started receiving it.',
                          content: (close: () => void) => (
                            <TakeBackDeliveryDialog
                              orderId={order.id}
                              deliveryId={row.original.id}
                              onSuccess={close}
                              onCancel={close}
                            />
                          ),
                        },
                      },
                    ]
                  : []),
              ]}
            />
          );
        },
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [featurePaths, navigate, order.b2b, order.id, unbilledTip],
  );

  const deliveriesTable = useDataTable({
    columns,
    slug: `commerce-site-order-${order.id}-deliveries`,
    label: 'delivery',
    query: deliveriesQuery.data
      ? { data: { result: deliveriesQuery.data, count: deliveriesQuery.data.length }, isLoading: false }
      : { data: undefined, isLoading: deliveriesQuery.isLoading },
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <DataTable
      table={deliveriesTable}
      mode="compact"
      emptyStateConfig={{
        icon: Truck,
        title: 'Not handed over yet',
        description: 'Each hand-over to a courier or our staff shows here with its invoice.',
      }}
    />
  );
};
