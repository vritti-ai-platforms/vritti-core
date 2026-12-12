import { ORG_PACKAGING_TYPES } from '@vritti/commerce-permissions/packaging-types';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { Typography } from '@vritti/quantum-ui/Typography';
import { Package, PackageOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { useRemovePackagingTypeItem } from '@/hooks/organization/packaging-types';
import type { PackagingTypeData, PackagingTypeItemData } from '@/schemas/packaging-types';
import { AddPackagingTypeItemDialog } from '../forms/AddPackagingTypeItemDialog';
import { EditPackagingTypeItemDialog } from '../forms/EditPackagingTypeItemDialog';

interface PackagingTypeItemsSectionProps {
  packagingType: PackagingTypeData;
}

export const PackagingTypeItemsSection: React.FC<PackagingTypeItemsSectionProps> = ({ packagingType }) => {
  const fmt = useFormatters();
  const addDialog = useDialog();
  const removeMutation = useRemovePackagingTypeItem(packagingType.id);

  const columns = useMemo<ColumnDef<PackagingTypeItemData>[]>(
    () => [
      { accessorKey: 'inventoryItemName', header: 'Item' },
      {
        accessorKey: 'inventoryItemSku',
        header: 'SKU',
        cell: ({ row }) => <StringCell value={row.original.inventoryItemSku} mono />,
      },
      {
        accessorKey: 'quantity',
        header: 'Quantity',
        cell: ({ row }) => (
          <span className="font-mono whitespace-nowrap">
            {fmt.number(row.original.quantity).primary} {row.original.uomSymbol}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'edit',
                icon: Pencil,
                label: 'Edit Quantity',
                permission: ORG_PACKAGING_TYPES.edit,
                dialog: {
                  title: 'Edit Quantity',
                  description: `How much ${row.original.inventoryItemName} one ${packagingType.name} package uses.`,
                  content: (close) => (
                    <EditPackagingTypeItemDialog
                      packagingTypeId={packagingType.id}
                      item={row.original}
                      onSuccess={close}
                      onCancel={close}
                    />
                  ),
                },
              },
              {
                id: 'remove',
                icon: Trash2,
                label: 'Remove',
                variant: 'destructive',
                permission: ORG_PACKAGING_TYPES.edit,
                disabled: removeMutation.isPending,
                confirm: {
                  title: `Remove ${row.original.inventoryItemName}?`,
                  description: `Packages of ${packagingType.name} will no longer use ${row.original.inventoryItemName}.`,
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                },
                onClick: () => removeMutation.mutateAsync(row.original.id),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [fmt, packagingType.id, packagingType.name, removeMutation.isPending, removeMutation.mutateAsync],
  );

  const itemsTable = useDataTable({
    columns,
    slug: `commerce-org-packaging-type-${packagingType.id}-items`,
    label: 'item',
    query: { data: { result: packagingType.items, count: packagingType.items.length }, isLoading: false },
    enableRowSelection: false,
    enableSorting: false,
  });

  return (
    <div>
      <Typography variant="overline" intent="muted" className="mb-3 block">
        Items
      </Typography>
      <DataTable
        table={itemsTable}
        mode="compact"
        permission={ORG_PACKAGING_TYPES.view}
        toolbarActions={{
          actions: (
            <Button
              shortcut="n"
              size="sm"
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={ORG_PACKAGING_TYPES.edit}
            >
              Add Item
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: PackageOpen,
          title: 'No items yet',
          description: 'Add the packaging items one package of this type uses, such as the box, tape and filler.',
          action: (
            <Button
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={ORG_PACKAGING_TYPES.edit}
            >
              Add Item
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Package}
        title="Add Item"
        description={`Add a packaging item one ${packagingType.name} package uses.`}
        content={(close) => (
          <AddPackagingTypeItemDialog packagingTypeId={packagingType.id} onSuccess={close} onCancel={close} />
        )}
      />
    </div>
  );
};
