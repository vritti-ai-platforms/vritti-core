import { useQueryClient } from '@tanstack/react-query';
import { SO_CARTS } from '@vritti/commerce-permissions/carts';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Pencil, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { SO_CART_LINES_TABLE_KEY, useCartLinesTable, useRemoveCartLine } from '@/hooks/sales-org/carts';
import type { CartLineData } from '@/schemas/carts';
import { AddCartLineDialog, CartLineQuantityDialog } from '../forms/CartLineDialogs';

export const ItemsTab: React.FC<{ cartId: string }> = ({ cartId }) => {
  const queryClient = useQueryClient();
  const tableQuery = useCartLinesTable(cartId);
  const addDialog = useDialog();
  const removeMutation = useRemoveCartLine();

  const columns = useMemo<ColumnDef<CartLineData>[]>(
    () => [
      { accessorKey: 'name', header: 'Product', enableSorting: true },
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => <StringCell value={row.original.code} mono />,
        enableSorting: true,
      },
      {
        accessorKey: 'quantity',
        header: 'Quantity',
        cell: ({ row }) => <NumberCell value={row.original.quantity} />,
        enableSorting: true,
      },
      { accessorKey: 'deliveringSiteName', header: 'Ships From', enableSorting: false },
      {
        accessorKey: 'unitPrice',
        header: 'Unit Price',
        cell: ({ row }) => <CurrencyCell value={row.original.unitPrice} />,
        enableSorting: false,
      },
      {
        accessorKey: 'lineTotal',
        header: 'Total',
        cell: ({ row }) => <CurrencyCell value={row.original.lineTotal} />,
        enableSorting: false,
      },
      {
        accessorKey: 'isAvailable',
        header: 'Status',
        cell: ({ row }) =>
          row.original.isAvailable ? (
            <Badge variant="success">Can be bought</Badge>
          ) : (
            <Badge variant="outline">Can't be bought</Badge>
          ),
        enableSorting: false,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'quantity',
                icon: Pencil,
                label: 'Change Quantity',
                permission: SO_CARTS.edit,
                dialog: {
                  title: 'Change Quantity',
                  description: row.original.name,
                  content: (close) => (
                    <CartLineQuantityDialog cartId={cartId} line={row.original} onSuccess={close} onCancel={close} />
                  ),
                },
              },
              {
                id: 'remove',
                icon: Trash2,
                label: 'Remove',
                variant: 'destructive',
                permission: SO_CARTS.delete,
                confirm: {
                  title: 'Remove item?',
                  description: `Remove "${row.original.name}" from this cart?`,
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                },
                onClick: () =>
                  removeMutation.mutateAsync({ cartId, offeringVariantId: row.original.offeringVariantId }),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [cartId, removeMutation.mutateAsync],
  );

  const table = useDataTable({
    columns,
    slug: `commerce-so-cart-${cartId}-items`,
    label: 'item',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: SO_CART_LINES_TABLE_KEY(cartId) }),
  });

  return (
    <>
      <DataTable
        table={table}
        mode="tab"
        permission={SO_CARTS.view}
        searchConfig={{
          columns: [
            { id: 'name', label: 'Product' },
            { id: 'code', label: 'Code' },
          ],
          searchAll: true,
        }}
        toolbarActions={{
          actions: (
            <Button
              shortcut="n"
              size="sm"
              permission={SO_CARTS.add}
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
            >
              Add Item
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: ShoppingCart,
          title: 'No items',
          description: 'Nothing has been added to this cart yet.',
          action: (
            <Button permission={SO_CARTS.add} startAdornment={<Plus className="size-4" />} onClick={addDialog.open}>
              Add Item
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Plus}
        title="Add Item"
        description="Pick the product and how many."
        content={(close) => <AddCartLineDialog cartId={cartId} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
