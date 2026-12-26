import { useQueryClient } from '@tanstack/react-query';
import { ORG_PRICING } from '@vritti/commerce-permissions/pricing';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  type RowAction,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { ListChecks, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import {
  PRICE_LISTS_TABLE_KEY,
  useDeletePriceList,
  usePriceListsTable,
  useSetPriceListActive,
} from '@/hooks/organization/pricing';
import { type PriceListData } from '@/schemas/pricing';
import { AddPriceListDialog, EditPriceListDialog } from '../forms/PriceListDialog';

export const PriceListsTab = () => {
  const queryClient = useQueryClient();
  const tableQuery = usePriceListsTable();
  const addDialog = useDialog();
  const deleteMutation = useDeletePriceList();
  const setActiveMutation = useSetPriceListActive();

  const columns = useMemo<ColumnDef<PriceListData>[]>(
    () => [
      {
        accessorKey: 'name',
        header: 'Name',
        enableSorting: true,
      },
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => <StringCell value={row.original.code} mono />,
        enableSorting: true,
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            permission={ORG_PRICING.priceLists.toggle}
            isLoading={setActiveMutation.isPending && setActiveMutation.variables?.id === row.original.id}
            onCheckedChange={(isActive) => setActiveMutation.mutate({ id: row.original.id, isActive })}
            ariaLabel={`Mark ${row.original.name} active`}
          />
        ),
        enableSorting: true,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const r = row.original;
          const actions: RowAction[] = [
            {
              id: 'edit',
              icon: Pencil,
              label: 'Edit',
              permission: ORG_PRICING.priceLists.edit,
              dialog: {
                title: 'Edit Price List',
                description: `Rename ${r.name}.`,
                content: (close) => <EditPriceListDialog priceList={r} onSuccess={close} onCancel={close} />,
              },
            },
            {
              id: 'delete',
              icon: Trash2,
              label: 'Delete',
              variant: 'destructive',
              permission: ORG_PRICING.priceLists.delete,
              confirm: {
                title: `Delete "${r.name}"?`,
                description: 'It will be permanently removed. This action cannot be undone.',
                confirmLabel: 'Delete',
                variant: 'destructive',
              },
              onClick: () => deleteMutation.mutateAsync(r.id),
            },
          ];
          return <RowActions actions={actions} />;
        },
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [deleteMutation, setActiveMutation],
  );

  const table = useDataTable({
    columns,
    slug: 'commerce-org-price-lists',
    label: 'price list',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PRICE_LISTS_TABLE_KEY }),
  });

  return (
    <>
      <DataTable
        table={table}
        mode="tab"
        permission={ORG_PRICING.priceLists.view}
        searchConfig={{
          columns: [
            { id: 'name', label: 'Name' },
            { id: 'code', label: 'Code' },
          ],
          searchAll: true,
        }}
        toolbarActions={{
          actions: (
            <Button
              shortcut="n"
              size="sm"
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={ORG_PRICING.priceLists.add}
            >
              Add Price List
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: ListChecks,
          title: 'No price lists',
          description: 'Add a price list to give a group of sites or customers their own prices.',
          action: (
            <Button
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={ORG_PRICING.priceLists.add}
            >
              Add Price List
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={ListChecks}
        title="Add Price List"
        description="A named group of sites or customers that share prices."
        content={(close) => <AddPriceListDialog onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
