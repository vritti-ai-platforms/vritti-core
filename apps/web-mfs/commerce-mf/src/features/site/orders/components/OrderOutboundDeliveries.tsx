import { useFeaturePaths } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import {
  type ColumnDef,
  DataTable,
  DateTimeCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Eye, FileText, Truck } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { OUTBOUND_DELIVERY_STEP } from '@/components/outbound-deliveries/outbound-delivery-labels';
import { useOrderOutboundDeliveries } from '@/hooks/site/orders';
import type { OrderDetail, OrderOutboundDelivery } from '@/schemas/orders';
import { customerBillingPath, outboundDeliveryPath } from '@/utils/featurePaths';

interface OrderOutboundDeliveriesProps {
  order: OrderDetail;
}

// The deliveries the order goes or went out on: where each stands, and the customer invoice it was billed on
export const OrderOutboundDeliveries = ({ order }: OrderOutboundDeliveriesProps) => {
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const deliveriesQuery = useOrderOutboundDeliveries(order.id);
  const unbilledTip =
    order.b2b && !order.b2b.invoiceExpected
      ? 'A transfer within one tax registration is not billed'
      : 'No invoice was raised for this outbound delivery';

  const columns = useMemo<ColumnDef<OrderOutboundDelivery>[]>(
    () => [
      {
        accessorKey: 'deliveryNumber',
        header: 'Outbound Delivery #',
        cell: ({ row }) => <StringCell value={row.original.deliveryNumber} mono />,
      },
      {
        accessorKey: 'step',
        header: 'Status',
        cell: ({ row }) => {
          const step = OUTBOUND_DELIVERY_STEP[row.original.step];
          return <Badge variant={step.variant}>{step.label}</Badge>;
        },
      },
      {
        accessorKey: 'goodsIssuedAt',
        header: 'Left At',
        cell: ({ row }) => <DateTimeCell value={row.original.goodsIssuedAt} />,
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
          const deliveryPath = outboundDeliveryPath(featurePaths, row.original);
          return (
            <RowActions
              actions={[
                {
                  id: 'view',
                  icon: Eye,
                  label: 'View',
                  disabled: !deliveryPath,
                  disabledTip: 'Outbound deliveries are not open to you',
                  onClick: () => deliveryPath && navigate(deliveryPath),
                },
                {
                  id: 'invoice',
                  icon: FileText,
                  label: 'View Invoice',
                  disabled: !invoicePath,
                  disabledTip: invoice ? 'Customer invoices are not open to you' : unbilledTip,
                  onClick: () => invoicePath && navigate(invoicePath),
                },
              ]}
            />
          );
        },
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [featurePaths, navigate, unbilledTip],
  );

  const deliveriesTable = useDataTable({
    columns,
    slug: `commerce-site-order-${order.id}-deliveries`,
    label: 'outbound delivery',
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
        title: 'No outbound deliveries',
        description: 'The outbound deliveries the order goes out on show here.',
      }}
    />
  );
};
