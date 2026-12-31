import { useQueryClient } from '@tanstack/react-query';
import { ORG_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, NumberCell, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { ArrowLeftRight, Package, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { FigureText, SizeText } from '@/components/storage/FigureText';
import {
  ORG_INVENTORY_ITEM_UOM_CONVERSIONS_KEY,
  useDeleteInventoryItemUomConversion,
  useInventoryItemUomConversionsTable,
} from '@/hooks/organization/inventory-items';
import { UOM_SIZE_KIND_LABELS } from '@/schemas/batch-size';
import type { InventoryItemUomConversionData } from '@/schemas/inventory-item-uom-conversions';
import type { InventoryTracking } from '@/schemas/inventory-items';
import { AddUomConversionForm } from './forms/AddUomConversionForm';
import { EditUomConversionForm } from './forms/EditUomConversionForm';

interface UomConversionsTabProps {
  inventoryItemId: string;
  itemUomId: string;
  itemUomSymbol: string;
  itemUomDecimals: number;
  tracking: InventoryTracking;
}

export const UomConversionsTab: React.FC<UomConversionsTabProps> = ({
  inventoryItemId,
  itemUomId,
  itemUomSymbol,
  itemUomDecimals,
  tracking,
}) => {
  const queryClient = useQueryClient();
  const addDialog = useDialog();
  const inventoryItemUomConversionsTableQuery = useInventoryItemUomConversionsTable(inventoryItemId);
  const deleteMutation = useDeleteInventoryItemUomConversion(inventoryItemId);

  const columns = useMemo<ColumnDef<InventoryItemUomConversionData>[]>(
    () => [
      {
        accessorKey: 'uomName',
        header: 'UOM',
        cell: ({ row }) => `${row.original.uomName} (${row.original.uomSymbol})`,
        enableSorting: true,
      },
      {
        id: 'conversion',
        header: 'Conversion',
        cell: ({ row }) => (
          <span className="font-mono">
            <NumberCell value={row.original.uomQty} /> {row.original.uomSymbol} ={' '}
            <NumberCell value={row.original.primaryUomQty} /> {itemUomSymbol}
          </span>
        ),
      },
      {
        accessorKey: 'sizeKind',
        header: 'Size',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span>{UOM_SIZE_KIND_LABELS[row.original.sizeKind]}</span>
            {row.original.tolerancePercent !== null && (
              <span className="text-xs text-muted-foreground">
                Up to <NumberCell value={row.original.tolerancePercent} />% more or less
              </span>
            )}
          </div>
        ),
        enableSorting: false,
      },
      {
        id: 'packWeight',
        header: 'Weight',
        cell: ({ row }) => <FigureText entry={row.original.figures.weight} />,
      },
      {
        id: 'packVolume',
        header: 'Volume',
        cell: ({ row }) => <FigureText entry={row.original.figures.volume} />,
      },
      {
        id: 'packDimensions',
        header: 'L × W × H',
        cell: ({ row }) => <SizeText size={row.original.figures.size} />,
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
                label: 'Edit',
                permission: ORG_INVENTORY_ITEMS.uomConversions.edit,
                dialog: {
                  title: 'Edit UOM Conversion',
                  description: `Update the conversion ratio and pack figures for ${row.original.uomName} (${row.original.uomSymbol}).`,
                  content: (close) => (
                    <EditUomConversionForm
                      inventoryItemId={inventoryItemId}
                      conversion={row.original}
                      itemUomSymbol={itemUomSymbol}
                      itemUomDecimals={itemUomDecimals}
                      tracking={tracking}
                      onSuccess={close}
                      onCancel={close}
                    />
                  ),
                },
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                permission: ORG_INVENTORY_ITEMS.uomConversions.delete,
                variant: 'destructive',
                disabled: !row.original.canDelete,
                disabledTip: row.original.isDisplayUnit
                  ? "It is the item's display unit — change that first."
                  : 'A supplier item is priced in this unit.',
                confirm: {
                  title: 'Remove conversion?',
                  description: `Remove the UOM conversion for "${row.original.uomName} (${row.original.uomSymbol})"?`,
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                },
                onClick: () => deleteMutation.mutateAsync(row.original.id),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [inventoryItemId, itemUomSymbol, itemUomDecimals, tracking, deleteMutation.mutateAsync],
  );

  const inventoryItemUomConversionsTable = useDataTable({
    columns,
    query: inventoryItemUomConversionsTableQuery,
    slug: `org-inventory-item-${inventoryItemId}-uom-conversions`,
    label: 'conversion',
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () =>
      queryClient.invalidateQueries({ queryKey: [...ORG_INVENTORY_ITEM_UOM_CONVERSIONS_KEY(inventoryItemId)] }),
  });

  return (
    <>
      <DataTable
        table={inventoryItemUomConversionsTable}
        mode="tab"
        permission={ORG_INVENTORY_ITEMS.uomConversions.view}
        toolbarActions={{
          actions: (
            <Button
              shortcut="n"
              size="sm"
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={ORG_INVENTORY_ITEMS.uomConversions.add}
            >
              Add Conversion
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: ArrowLeftRight,
          title: 'No UOM conversions',
          description:
            'No per-item UOM conversions defined. Add one to specify how an alternative UOM relates to this item.',
          action: (
            <Button
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={ORG_INVENTORY_ITEMS.uomConversions.add}
            >
              Add Conversion
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Package}
        title="Add UOM Conversion"
        description="Specify a conversion factor for this inventory item."
        content={(close) => (
          <AddUomConversionForm
            inventoryItemId={inventoryItemId}
            itemUomId={itemUomId}
            itemUomSymbol={itemUomSymbol}
            itemUomDecimals={itemUomDecimals}
            tracking={tracking}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
