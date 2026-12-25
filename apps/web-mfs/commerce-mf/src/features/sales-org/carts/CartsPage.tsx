import { useQueryClient } from '@tanstack/react-query';
import { SO_CARTS } from '@vritti/commerce-permissions/carts';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  DateTimeCell,
  NumberCell,
  RowActions,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Eye, Plus, ShoppingCart } from 'lucide-react';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { SO_CARTS_TABLE_KEY, useCartsTable } from '@/hooks/sales-org/carts';
import type { CartData } from '@/schemas/carts';
import { OpenCartDialog } from './forms/OpenCartDialog';

// The carts customers hold with this sales organization, one per channel
export const CartsPage = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const tableQuery = useCartsTable();
  const openDialog = useDialog();

  const columns = useMemo<ColumnDef<CartData>[]>(
    () => [
      { accessorKey: 'partyName', header: 'Customer', enableSorting: true },
      { accessorKey: 'distributionChannelName', header: 'Channel', enableSorting: false },
      { accessorKey: 'selectedSiteName', header: 'Chosen Store', enableSorting: false },
      {
        accessorKey: 'itemCount',
        header: 'Items',
        cell: ({ row }) => <NumberCell value={row.original.itemCount} />,
        enableSorting: false,
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) =>
          row.original.checkoutStartedAt ? (
            <Badge variant="warning">Checking out</Badge>
          ) : (
            <Badge variant="secondary">Open</Badge>
          ),
        enableSorting: false,
      },
      {
        accessorKey: 'createdAt',
        header: 'Opened',
        cell: ({ row }) => <DateTimeCell value={row.original.createdAt} />,
        enableSorting: true,
      },
      {
        accessorKey: 'updatedAt',
        header: 'Last Changed',
        cell: ({ row }) => <DateTimeCell value={row.original.updatedAt} />,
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
                onClick: () => navigate(buildSlug(row.original.partyName, row.original.id)),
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

  const table = useDataTable({
    columns,
    slug: 'commerce-so-carts',
    label: 'cart',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: SO_CARTS_TABLE_KEY }),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Carts"
        description="What customers have put in their cart with this sales organization, one cart per channel"
      />

      <DataTable
        table={table}
        permission={SO_CARTS.view}
        searchConfig={{ columns: [{ id: 'partyName', label: 'Customer' }], searchAll: true }}
        toolbarActions={{
          actions: (
            <Button
              shortcut="n"
              size="sm"
              permission={SO_CARTS.add}
              startAdornment={<Plus className="size-4" />}
              onClick={openDialog.open}
            >
              Open Cart
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: ShoppingCart,
          title: 'No open carts',
          description: 'A cart appears here when a customer adds something, or when you open one for them.',
          action: (
            <Button permission={SO_CARTS.add} startAdornment={<Plus className="size-4" />} onClick={openDialog.open}>
              Open Cart
            </Button>
          ),
        }}
      />

      <Dialog
        handle={openDialog}
        icon={ShoppingCart}
        title="Open a Cart"
        description="Pick the channel and the customer the cart is for."
        content={(close) => <OpenCartDialog onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
