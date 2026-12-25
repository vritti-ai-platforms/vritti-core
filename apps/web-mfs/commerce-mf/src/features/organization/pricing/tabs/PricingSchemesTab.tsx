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
import { Calculator, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import {
  PRICING_SCHEMES_TABLE_KEY,
  useDeletePricingScheme,
  usePricingSchemesTable,
  useSetPricingSchemeActive,
} from '@/hooks/organization/pricing';
import { type PricingSchemeData, PricingSchemeStepKindValues } from '@/schemas/pricing';
import { AddPricingSchemeDialog, EditPricingSchemeDialog } from '../forms/PricingSchemeDialog';

export const PricingSchemesTab = () => {
  const queryClient = useQueryClient();
  const tableQuery = usePricingSchemesTable();
  const addDialog = useDialog();
  const deleteMutation = useDeletePricingScheme();
  const setActiveMutation = useSetPricingSchemeActive();

  const columns = useMemo<ColumnDef<PricingSchemeData>[]>(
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
        header: 'Steps',
        cell: ({ row }) => (
          <div className="flex flex-wrap gap-1">
            {row.original.steps.map((step) => (
              <Badge key={step.stepNumber} variant="outline">
                {step.stepNumber}.{' '}
                {step.kind === PricingSchemeStepKindValues.ELEMENT ? step.priceElementName : step.label}
                {step.fromStepNumber ? ` (% of ${step.fromStepNumber})` : ''}
              </Badge>
            ))}
          </div>
        ),
        enableSorting: false,
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            permission={ORG_PRICING.schemes.toggle}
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
              permission: ORG_PRICING.schemes.edit,
              dialog: {
                title: 'Edit Pricing Scheme',
                description: `Change the steps of ${r.name}.`,
                content: (close) => <EditPricingSchemeDialog scheme={r} onSuccess={close} onCancel={close} />,
              },
            },
            {
              id: 'delete',
              icon: Trash2,
              label: 'Delete',
              variant: 'destructive',
              permission: ORG_PRICING.schemes.delete,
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
    slug: 'commerce-org-pricing-schemes',
    label: 'pricing scheme',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PRICING_SCHEMES_TABLE_KEY }),
  });

  return (
    <>
      <DataTable
        table={table}
        permission={ORG_PRICING.schemes.view}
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
              permission={ORG_PRICING.schemes.add}
            >
              Add Pricing Scheme
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Calculator,
          title: 'No pricing schemes',
          description: 'Add a pricing scheme to say how a price is built.',
          action: (
            <Button
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={ORG_PRICING.schemes.add}
            >
              Add Pricing Scheme
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Calculator}
        title="Add Pricing Scheme"
        description="The numbered steps that build a price, run from the lowest number up."
        content={(close) => <AddPricingSchemeDialog onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
