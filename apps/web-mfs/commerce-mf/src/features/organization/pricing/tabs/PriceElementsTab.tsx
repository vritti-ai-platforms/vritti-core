import { useQueryClient } from '@tanstack/react-query';
import { ORG_PRICING } from '@vritti/commerce-permissions/pricing';
import { Badge } from '@vritti/quantum-ui/Badge';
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
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import {
  PRICE_ELEMENTS_TABLE_KEY,
  useDeletePriceElement,
  usePriceElementsTable,
  useSetPriceElementActive,
} from '@/hooks/organization/pricing';
import {
  PRICE_CALCULATION_LABEL,
  PRICE_ELEMENT_KIND_LABEL,
  PRICE_ELEMENT_SOURCE_LABEL,
  PRICE_SCALE_BASIS_LABEL,
  type PriceElementData,
} from '@/schemas/pricing';
import { AddPriceElementDialog, EditPriceElementDialog } from '../forms/PriceElementDialog';

export const PriceElementsTab = () => {
  const queryClient = useQueryClient();
  const tableQuery = usePriceElementsTable();
  const addDialog = useDialog();
  const deleteMutation = useDeletePriceElement();
  const setActiveMutation = useSetPriceElementActive();

  const columns = useMemo<ColumnDef<PriceElementData>[]>(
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
        accessorKey: 'kind',
        header: 'Kind',
        cell: ({ row }) => <Badge variant="outline">{PRICE_ELEMENT_KIND_LABEL[row.original.kind]}</Badge>,
        enableSorting: false,
      },
      {
        accessorKey: 'source',
        header: 'Value Comes From',
        cell: ({ row }) => PRICE_ELEMENT_SOURCE_LABEL[row.original.source],
        enableSorting: false,
      },
      {
        accessorKey: 'calculation',
        header: 'Calculated As',
        cell: ({ row }) => PRICE_CALCULATION_LABEL[row.original.calculation],
        enableSorting: false,
      },
      {
        accessorKey: 'scaleBasis',
        header: 'Scales',
        cell: ({ row }) => PRICE_SCALE_BASIS_LABEL[row.original.scaleBasis],
        enableSorting: false,
      },
      {
        accessorKey: 'priceSearchSequenceName',
        header: 'Search Sequence',
        cell: ({ row }) => <StringCell value={row.original.priceSearchSequenceName} />,
        enableSorting: false,
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            permission={ORG_PRICING.elements.toggle}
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
              permission: ORG_PRICING.elements.edit,
              dialog: {
                title: 'Edit Price Element',
                description: `Rename ${r.name} or change where its records are searched.`,
                content: (close) => <EditPriceElementDialog element={r} onSuccess={close} onCancel={close} />,
              },
            },
            {
              id: 'delete',
              icon: Trash2,
              label: 'Delete',
              variant: 'destructive',
              permission: ORG_PRICING.elements.delete,
              disabled: !r.canDelete,
              disabledTip: 'A pricing scheme still uses this price element',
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
    slug: 'commerce-org-price-elements',
    label: 'price element',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PRICE_ELEMENTS_TABLE_KEY }),
  });

  return (
    <>
      <DataTable
        table={table}
        mode="tab"
        permission={ORG_PRICING.elements.view}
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
              permission={ORG_PRICING.elements.add}
            >
              Add Price Element
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Tag,
          title: 'No price elements',
          description: 'Add a price element to start building pricing schemes.',
          action: (
            <Button
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={ORG_PRICING.elements.add}
            >
              Add Price Element
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Tag}
        title="Add Price Element"
        description="One building block of a price: a price, a discount or a surcharge."
        content={(close) => <AddPriceElementDialog onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
