import { useQueryClient } from '@tanstack/react-query';
import { ORG_UOM } from '@vritti/commerce-permissions/uom';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { Pencil, Plus, Ruler, Trash2 } from 'lucide-react';
import { useMemo } from 'react';
import { UOM_TABLE_KEY, useDeleteUom, useUomTable } from '@/hooks/organization/uom';
import { type UomData, UomKindValues } from '@/schemas/uom';
import type { UomDimensionDetailData } from '@/schemas/uom-dimensions';
import { UomFilter } from '@/selectors/uom';
import { AddUomDialog } from '../forms/AddUomDialog';
import { EditUomDialog } from '../forms/EditUomDialog';

interface UomTableProps {
  dimension: UomDimensionDetailData;
}

export const UomTable: React.FC<UomTableProps> = ({ dimension }) => {
  const dimensionId = dimension.id;
  const queryClient = useQueryClient();
  const uomTableQuery = useUomTable(dimensionId);
  const deleteMutation = useDeleteUom();
  const addDialog = useDialog();

  const columns = useMemo<ColumnDef<UomData>[]>(
    () => [
      {
        accessorKey: 'symbol',
        header: 'Symbol',
        enableSorting: true,
        cell: ({ row }) => <StringCell value={row.original.symbol} mono />,
      },
      {
        accessorKey: 'name',
        header: 'Name',
        enableSorting: true,
      },
      {
        id: 'kind',
        header: 'Kind',
        cell: ({ row }) => (
          <Badge variant={row.original.baseUnitId === null ? 'secondary' : 'outline'}>
            {row.original.baseUnitId === null ? 'Base' : 'Derived'}
          </Badge>
        ),
        enableSorting: false,
      },
      {
        id: 'baseUnit',
        header: 'Base',
        cell: ({ row }) => <StringCell value={row.original.baseUnitSymbol} mono className="text-muted-foreground" />,
        enableSorting: false,
      },
      {
        accessorKey: 'baseUomQty',
        header: 'Conversion',
        enableSorting: true,
        cell: ({ row }) => {
          const { baseUomQty, uomQty, symbol, baseUnitSymbol } = row.original;
          if (baseUnitSymbol == null) return <span className="text-muted-foreground">—</span>;
          return (
            <span className="font-mono">
              <NumberCell value={uomQty} /> {symbol} = <NumberCell value={baseUomQty} /> {baseUnitSymbol}
            </span>
          );
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const uom = row.original;
          const isBase = uom.baseUnitId === null;
          return (
            <RowActions
              actions={[
                {
                  id: 'edit',
                  icon: Pencil,
                  label: 'Edit',
                  disabled: !uom.canEdit,
                  dialog: {
                    title: 'Edit UOM',
                    description: 'Update this unit of measure.',
                    badgeSlot: <Badge variant="secondary">{isBase ? 'Base unit' : 'Derived unit'}</Badge>,
                    content: (close) => <EditUomDialog uom={uom} onSuccess={close} onCancel={close} />,
                  },
                },
                {
                  id: 'delete',
                  icon: Trash2,
                  label: 'Delete',
                  variant: 'destructive',
                  confirm: {
                    title: `Delete "${uom.name}"?`,
                    description: 'This unit will be permanently removed.',
                    confirmLabel: 'Delete',
                    variant: 'destructive',
                  },
                  onClick: () => deleteMutation.mutateAsync(uom.id),
                  disabled: !uom.canDelete,
                },
              ]}
            />
          );
        },
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [deleteMutation.mutateAsync],
  );

  const uomTable = useDataTable({
    columns,
    query: uomTableQuery,
    slug: `commerce-org-uom-${dimensionId}`,
    label: 'UOM',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: [...UOM_TABLE_KEY, dimensionId] }),
  });

  return (
    <>
      <DataTable
        table={uomTable}
        permission={ORG_UOM.view}
        mode="compact"
        filters={[
          <SelectFilter
            key="kind"
            name="kind"
            label="Kind"
            options={[
              { label: 'Base', value: 'base' },
              { label: 'Derived', value: 'derived' },
            ]}
          />,
          <UomFilter
            key="baseUnitId"
            name="baseUnitId"
            label="Base Unit"
            dimensionId={dimensionId}
            kind={UomKindValues.BASE}
          />,
        ]}
        toolbarActions={{
          actions: (
            <Button
              shortcut="n"
              size="sm"
              onClick={addDialog.open}
              startAdornment={<Plus className="size-4" />}
              permission={ORG_UOM.add}
            >
              Add UOM
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Ruler,
          title: 'No UOMs yet',
          description: 'Add a UOM to this dimension.',
          action: (
            <Button onClick={addDialog.open} startAdornment={<Plus className="size-4" />} permission={ORG_UOM.add}>
              Add UOM
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Ruler}
        title="Add UOM"
        description="Add a new unit of measure to this dimension."
        content={(close) => <AddUomDialog dimension={dimension} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
