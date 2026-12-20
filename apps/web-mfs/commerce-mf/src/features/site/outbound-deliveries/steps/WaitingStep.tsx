import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { type ColumnDef, DataTable, NumberCell, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Package } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import type { OutboundDeliveryDetail, OutboundDeliveryItemData } from '@/schemas/outbound-deliveries';

interface WaitingStepProps {
  delivery: OutboundDeliveryDetail;
  // The step's actions, shown in the table's toolbar
  actions?: React.ReactNode;
}

// What the delivery carries: each line with the order or PO it is for, how many, how many have stock set aside and
// how many are packed
export const WaitingStep = ({ delivery, actions }: WaitingStepProps) => {
  const columns = useMemo<ColumnDef<OutboundDeliveryItemData>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Item',
        cell: ({ row }) => (
          <div>
            <span className="font-medium">{row.original.name}</span>
            {row.original.code && (
              <StringCell value={row.original.code} mono className="text-muted-foreground text-xs" />
            )}
          </div>
        ),
      },
      {
        id: 'source',
        header: 'For',
        cell: ({ row }) => <StringCell value={row.original.orderNumber ?? row.original.poNumber} mono />,
      },
      { accessorKey: 'quantity', header: 'Qty', cell: ({ row }) => <NumberCell value={row.original.quantity} /> },
      {
        accessorKey: 'allocatedQuantity',
        header: 'In Stock',
        cell: ({ row }) =>
          row.original.allocatedQuantity < row.original.quantity ? (
            <span className="font-medium text-destructive-ink">
              {row.original.allocatedQuantity} of {row.original.quantity}
            </span>
          ) : (
            <NumberCell value={row.original.allocatedQuantity} />
          ),
      },
      {
        accessorKey: 'fulfilledQuantity',
        header: 'Packed',
        cell: ({ row }) => <NumberCell value={row.original.fulfilledQuantity} />,
      },
    ],
    [],
  );

  const itemsTable = useDataTable({
    columns,
    query: { data: { result: delivery.items, count: delivery.items.length } },
    slug: 'commerce-site-outbound-delivery-items',
    label: 'line',
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <DataTable
      table={itemsTable}
      mode="stepper"
      toolbarActions={{ actions }}
      permission={SITE_OUTBOUND_DELIVERIES.view}
      emptyStateConfig={{ icon: Package, title: 'No lines', description: 'The outbound delivery carries nothing yet.' }}
    />
  );
};
