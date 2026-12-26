import { useQueryClient } from '@tanstack/react-query';
import { ORG_PRICING } from '@vritti/commerce-permissions/pricing';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  NumberCell,
  type RowAction,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Pencil, Plus, Scale, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import {
  PRICE_EXCLUSION_GROUPS_TABLE_KEY,
  useDeletePriceExclusionGroup,
  usePriceExclusionGroupsTable,
} from '@/hooks/organization/pricing';
import type { PriceExclusionGroupData } from '@/schemas/pricing';
import { AddPriceExclusionGroupDialog, EditPriceExclusionGroupDialog } from '../forms/PriceExclusionGroupDialog';

// The named sets of price elements a pricing scheme's exclusion rules weigh against each other
export const PriceExclusionGroupsTab = () => {
  const queryClient = useQueryClient();
  const tableQuery = usePriceExclusionGroupsTable();
  const addDialog = useDialog();
  const deleteMutation = useDeletePriceExclusionGroup();

  const columns = useMemo<ColumnDef<PriceExclusionGroupData>[]>(
    () => [
      { accessorKey: 'name', header: 'Name', enableSorting: true },
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => <StringCell value={row.original.code} mono />,
        enableSorting: true,
      },
      {
        id: 'elements',
        header: 'Price Elements',
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.elements.map((element) => (
              <Badge key={element.priceElementId} variant="outline">
                {element.priceElementName}
              </Badge>
            ))}
          </div>
        ),
        enableSorting: false,
      },
      {
        accessorKey: 'schemeCount',
        header: 'Used By Rules',
        cell: ({ row }) => <NumberCell value={row.original.schemeCount} />,
        enableSorting: false,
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
              permission: ORG_PRICING.exclusionGroups.edit,
              dialog: {
                title: 'Edit Exclusion Group',
                description: `Change the price elements of ${r.name}.`,
                content: (close) => <EditPriceExclusionGroupDialog group={r} onSuccess={close} onCancel={close} />,
              },
            },
            {
              id: 'delete',
              icon: Trash2,
              label: 'Delete',
              variant: 'destructive',
              permission: ORG_PRICING.exclusionGroups.delete,
              disabled: !r.canDelete,
              disabledTip: `Used by ${pluralize('exclusion rule', r.schemeCount, true)} of pricing schemes; remove it from them first`,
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
    [deleteMutation],
  );

  const table = useDataTable({
    columns,
    slug: 'commerce-org-price-exclusion-groups',
    label: 'exclusion group',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PRICE_EXCLUSION_GROUPS_TABLE_KEY }),
  });

  return (
    <>
      <DataTable
        table={table}
        mode="tab"
        permission={ORG_PRICING.exclusionGroups.view}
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
              permission={ORG_PRICING.exclusionGroups.add}
            >
              Add Exclusion Group
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Scale,
          title: 'No exclusion groups',
          description: 'Add a group of discounts or surcharges that should not all apply together.',
          action: (
            <Button
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={ORG_PRICING.exclusionGroups.add}
            >
              Add Exclusion Group
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Scale}
        title="Add Exclusion Group"
        description="Price elements a pricing scheme weighs against each other, so that not all of them apply."
        content={(close) => <AddPriceExclusionGroupDialog onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
