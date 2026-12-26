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

import { ListOrdered, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import {
  PRICE_SEARCH_SEQUENCES_TABLE_KEY,
  useDeletePriceSearchSequence,
  usePriceSearchSequencesTable,
} from '@/hooks/organization/pricing';
import { PRICE_SEARCH_WHAT_LABEL, PRICE_SEARCH_WHO_LABEL, type PriceSearchSequenceData } from '@/schemas/pricing';
import { AddSearchSequenceDialog, EditSearchSequenceDialog } from '../forms/SearchSequenceDialog';

export const SearchSequencesTab = () => {
  const queryClient = useQueryClient();
  const tableQuery = usePriceSearchSequencesTable();
  const addDialog = useDialog();
  const deleteMutation = useDeletePriceSearchSequence();

  const columns = useMemo<ColumnDef<PriceSearchSequenceData>[]>(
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
        id: 'steps',
        header: 'Looks In, First to Last',
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.steps.map((step, index) => (
              <Badge key={`${step.who}:${step.what}`} variant="outline">
                {index + 1}. {PRICE_SEARCH_WHO_LABEL[step.who]} · {PRICE_SEARCH_WHAT_LABEL[step.what]}
              </Badge>
            ))}
          </div>
        ),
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
              permission: ORG_PRICING.searchSequences.edit,
              dialog: {
                title: 'Edit Search Sequence',
                description: `Change where ${r.name} looks.`,
                content: (close) => <EditSearchSequenceDialog sequence={r} onSuccess={close} onCancel={close} />,
              },
            },
            {
              id: 'delete',
              icon: Trash2,
              label: 'Delete',
              variant: 'destructive',
              permission: ORG_PRICING.searchSequences.delete,
              disabled: !r.canDelete,
              disabledTip: 'Price elements still use this search sequence',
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
    slug: 'commerce-org-price-search-sequences',
    label: 'search sequence',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PRICE_SEARCH_SEQUENCES_TABLE_KEY }),
  });

  return (
    <>
      <DataTable
        table={table}
        mode="tab"
        permission={ORG_PRICING.searchSequences.view}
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
              permission={ORG_PRICING.searchSequences.add}
            >
              Add Search Sequence
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: ListOrdered,
          title: 'No search sequences',
          description: 'Add a search sequence to say where a price element looks for its records.',
          action: (
            <Button
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={ORG_PRICING.searchSequences.add}
            >
              Add Search Sequence
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={ListOrdered}
        title="Add Search Sequence"
        description="The order in which price records are looked for; the first one found is used."
        content={(close) => <AddSearchSequenceDialog onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
