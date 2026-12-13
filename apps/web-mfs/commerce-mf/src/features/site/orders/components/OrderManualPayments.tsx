import { SITE_ORDERS } from '@vritti/commerce-permissions/orders';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  DateTimeCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { Banknote, Pencil, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { useDeleteOrderManualPayment, useOrderManualPayments } from '@/hooks/site/orders';
import { ORDER_PAYMENT_METHOD_LABELS, type OrderDetail, type OrderManualPayment } from '@/schemas/orders';
import { EditPaymentDialog } from '../forms/payments/ManualPaymentDialog';

interface OrderManualPaymentsProps {
  order: OrderDetail;
}

// The payments staff recorded against the order by hand — cash, UPI, a bank transfer, a card machine — latest first
export const OrderManualPayments = ({ order }: OrderManualPaymentsProps) => {
  const paymentsQuery = useOrderManualPayments(order.id);
  const deleteMutation = useDeleteOrderManualPayment();
  const fmt = useFormatters();

  const columns = useMemo<ColumnDef<OrderManualPayment>[]>(
    () => [
      {
        accessorKey: 'paidAt',
        header: 'Paid At',
        cell: ({ row }) => <DateTimeCell value={row.original.paidAt} />,
      },
      {
        accessorKey: 'method',
        header: 'Method',
        cell: ({ row }) => ORDER_PAYMENT_METHOD_LABELS[row.original.method],
      },
      {
        accessorKey: 'amount',
        header: 'Amount',
        cell: ({ row }) => <CurrencyCell value={row.original.amount} />,
      },
      {
        accessorKey: 'reference',
        header: 'Reference',
        cell: ({ row }) => <StringCell value={row.original.reference} mono />,
      },
      {
        accessorKey: 'notes',
        header: 'Notes',
        cell: ({ row }) => <StringCell value={row.original.notes} />,
      },
      {
        id: 'actions',
        header: '',
        enableHiding: false,
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'edit',
                icon: Pencil,
                label: 'Edit',
                permission: SITE_ORDERS.payments.edit,
                dialog: {
                  title: 'Edit Payment',
                  description: `A payment recorded against ${order.orderNumber}.`,
                  content: (close) => (
                    <EditPaymentDialog order={order} payment={row.original} onSuccess={close} onCancel={close} />
                  ),
                },
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive',
                permission: SITE_ORDERS.payments.delete,
                confirm: {
                  title: 'Delete this payment?',
                  description: `The ${ORDER_PAYMENT_METHOD_LABELS[row.original.method]} payment of ${fmt.currency(row.original.amount).primary} comes off ${order.orderNumber}. Its payment status stays as it is.`,
                  confirmLabel: 'Delete',
                  variant: 'destructive',
                },
                onClick: () => deleteMutation.mutateAsync({ id: order.id, paymentId: row.original.id }),
              },
            ]}
          />
        ),
      },
    ],
    [order, fmt.currency, deleteMutation.mutateAsync],
  );

  const paymentsTable = useDataTable({
    columns,
    query: {
      data: { result: paymentsQuery.data ?? [], count: paymentsQuery.data?.length ?? 0 },
      isLoading: paymentsQuery.isLoading,
    },
    slug: 'commerce-site-order-manual-payments',
    label: 'payment',
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <DataTable
      table={paymentsTable}
      mode="tab"
      permission={SITE_ORDERS.payments.view}
      emptyStateConfig={{
        icon: Banknote,
        title: 'No recorded payments',
        description: 'Payments taken in cash, by UPI, bank transfer or card machine appear here once recorded.',
      }}
    />
  );
};
