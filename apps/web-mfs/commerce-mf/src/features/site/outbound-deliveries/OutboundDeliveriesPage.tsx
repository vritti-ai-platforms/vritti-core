import { useQueryClient } from '@tanstack/react-query';
import { SITE_OUTBOUND_DELIVERIES } from '@vritti/commerce-permissions/outbound-deliveries';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  DateTimeCell,
  getSelectionColumn,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Eye, Printer, Truck } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  OUTBOUND_DELIVERY_KIND_LABELS,
  OUTBOUND_DELIVERY_SHIPMENT_STATUS,
  OUTBOUND_DELIVERY_STATUS,
} from '@/components/outbound-deliveries/outbound-delivery-labels';
import {
  OUTBOUND_DELIVERIES_TABLE_KEY,
  useOutboundDeliveriesTable,
  useOutboundDeliveryLabelsFile,
} from '@/hooks/site/outbound-deliveries';
import { type OutboundDeliveryRow, OutboundDeliveryStatusValues } from '@/schemas/outbound-deliveries';
import { printLabelFile, toastLabelRefusal } from './components/label-files';
import { OutboundDeliveryStepBadge } from './components/OutboundDeliveryStepBadge';

const STATUS_OPTIONS = Object.entries(OUTBOUND_DELIVERY_STATUS).map(([value, { label }]) => ({ value, label }));
const KIND_OPTIONS = Object.entries(OUTBOUND_DELIVERY_KIND_LABELS).map(([value, label]) => ({ value, label }));

// `…/deliveries` — what this site sends out: sales to customers and stock to our other sites, each packed and shipped
// on its own page
export const OutboundDeliveriesPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const deliveriesQuery = useOutboundDeliveriesTable();
  const labelsMutation = useOutboundDeliveryLabelsFile({ onError: toastLabelRefusal });

  const columns = useMemo<ColumnDef<OutboundDeliveryRow>[]>(
    () => [
      getSelectionColumn<OutboundDeliveryRow>(),
      {
        accessorKey: 'deliveryNumber',
        header: 'Outbound Delivery #',
        cell: ({ row }) => <StringCell value={row.original.deliveryNumber} mono className="font-medium" />,
        enableSorting: true,
      },
      {
        accessorKey: 'kind',
        header: 'Type',
        cell: ({ row }) => <Badge variant="outline">{OUTBOUND_DELIVERY_KIND_LABELS[row.original.kind]}</Badge>,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <OutboundDeliveryStepBadge delivery={row.original} />,
      },
      {
        accessorKey: 'shipmentStatus',
        header: 'Shipment',
        cell: ({ row }) => {
          const { shipmentStatus } = row.original;
          if (!shipmentStatus) return <StringCell value={null} />;
          const badge = OUTBOUND_DELIVERY_SHIPMENT_STATUS[shipmentStatus];
          return <Badge variant={badge.variant}>{badge.label}</Badge>;
        },
      },
      {
        accessorKey: 'shipToName',
        header: 'Receiver',
        cell: ({ row }) => <StringCell value={row.original.shipToName} />,
        enableSorting: true,
      },
      {
        id: 'sourceNumbers',
        header: 'For',
        cell: ({ row }) => <StringCell value={row.original.sourceNumbers.join(', ')} mono />,
      },
      { accessorKey: 'itemCount', header: 'Lines', cell: ({ row }) => <NumberCell value={row.original.itemCount} /> },
      {
        accessorKey: 'packageCount',
        header: 'Packages',
        cell: ({ row }) => <NumberCell value={row.original.packageCount} />,
      },
      {
        accessorKey: 'createdAt',
        header: 'Created At',
        cell: ({ row }) => <DateTimeCell value={row.original.createdAt} />,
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
                onClick: () => navigate(buildSlug(row.original.deliveryNumber, row.original.id)),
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

  const deliveriesTable = useDataTable({
    columns,
    slug: 'commerce-site-outbound-deliveries',
    label: 'outbound delivery',
    query: deliveriesQuery,
    enableRowSelection: (row) => row.original.status === OutboundDeliveryStatusValues.READY_FOR_PICKUP,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: OUTBOUND_DELIVERIES_TABLE_KEY }),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Outbound Deliveries" description="Pack and ship what this site sends out" />

      <DataTable
        table={deliveriesTable}
        permission={SITE_OUTBOUND_DELIVERIES.view}
        selectActions={(rows) => (
          <Button
            size="sm"
            variant="outline"
            permission={SITE_OUTBOUND_DELIVERIES.view}
            startAdornment={<Printer className="size-4" />}
            isLoading={labelsMutation.isPending}
            onClick={() =>
              labelsMutation.mutate({ deliveryIds: rows.map((row) => row.original.id) }, { onSuccess: printLabelFile })
            }
          >
            Print Labels
          </Button>
        )}
        searchConfig={{
          columns: [
            { id: 'deliveryNumber', label: 'Outbound Delivery #' },
            { id: 'shipToName', label: 'Receiver' },
          ],
          searchAll: true,
        }}
        contextBar={
          <>
            <SelectFilter name="kind" label="Type" multiple options={KIND_OPTIONS} placeholder="All" mode="context" />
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
        emptyStateConfig={{
          icon: Truck,
          title: 'No outbound deliveries',
          description:
            'An outbound delivery opens when an order is placed or another of our sites orders stock from here.',
        }}
      />
    </div>
  );
};
