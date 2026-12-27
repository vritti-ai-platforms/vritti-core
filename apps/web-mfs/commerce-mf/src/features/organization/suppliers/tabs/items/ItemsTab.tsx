import { useQueryClient } from '@tanstack/react-query';
import { ORG_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  getSelectionColumn,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDataDialog, useDialog } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { ValueFilter } from '@vritti/quantum-ui/ValueFilter';
import { Boxes, ClipboardList, Clock, Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { useMemo } from 'react';
import {
  ORG_SUPPLIER_ITEMS_TABLE_KEY,
  useSupplierItemsTable,
  useUnlinkSupplierItem,
} from '@/hooks/organization/suppliers';
import type { SupplierItemTableRow } from '@/schemas/suppliers';
import { AddSupplierItemDialog } from './forms/AddSupplierItemDialog';
import { SetSupplierItemDefaultLeadTimeDialog } from './forms/SetSupplierItemDefaultLeadTimeDialog';
import { SetSupplierItemMinOrderDialog } from './forms/SetSupplierItemMinOrderDialog';
import { UpdateSupplierItemDialog } from './forms/UpdateSupplierItemDialog';

interface ItemsTabProps {
  supplierId: string;
  // One of our own sites: its items keep our own code and name, so the supplier's are not asked for or shown
  isInternal: boolean;
}

export const ItemsTab = ({ supplierId, isInternal }: ItemsTabProps) => {
  const queryClient = useQueryClient();
  const addItemDialog = useDialog();
  // each bulk dialog opens for the supplier items ticked then
  const setMinOrderDialog = useDataDialog<string[]>();
  const setDefaultLeadTimeDialog = useDataDialog<string[]>();
  const supplierItemsTableQuery = useSupplierItemsTable(supplierId);

  const linkedItemColumns = useMemo<ColumnDef<SupplierItemTableRow>[]>(
    () => [
      getSelectionColumn<SupplierItemTableRow>(),
      {
        accessorKey: 'inventoryItemName',
        header: 'Inventory Item',
        cell: ({ row }) => <StringCell value={row.original.inventoryItemName} />,
      },
      ...(isInternal
        ? []
        : [
            {
              accessorKey: 'supplierItemCode',
              header: 'Item Code',
              cell: ({ row }) => <StringCell value={row.original.supplierItemCode} />,
            } satisfies ColumnDef<SupplierItemTableRow>,
            {
              accessorKey: 'supplierItemName',
              header: 'Supplier Item Name',
              cell: ({ row }) => <StringCell value={row.original.supplierItemName} />,
            } satisfies ColumnDef<SupplierItemTableRow>,
          ]),
      {
        accessorKey: 'uomSymbol',
        header: 'UOM',
        cell: ({ row }) => row.original.uomSymbol,
      },
      {
        accessorKey: 'defaultLeadTimeDays',
        header: 'Default Lead Time',
        cell: ({ row }) => (row.original.defaultLeadTimeDays != null ? `${row.original.defaultLeadTimeDays} d` : '—'),
      },
      {
        accessorKey: 'minOrderQuantity',
        header: 'Min Order',
        cell: ({ row }) =>
          row.original.minOrderQuantity != null ? <NumberCell value={row.original.minOrderQuantity} /> : '—',
      },
      {
        accessorKey: 'preferredSiteCount',
        header: 'Preferred',
        enableSorting: false,
        cell: ({ row }) =>
          row.original.preferredSiteCount > 0 ? (
            <Badge variant="success">{pluralize('site', row.original.preferredSiteCount, true)}</Badge>
          ) : (
            '—'
          ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => <ItemRowActions supplierId={supplierId} isInternal={isInternal} item={row.original} />,
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [supplierId, isInternal],
  );

  const supplierItemsTable = useDataTable({
    columns: linkedItemColumns,
    slug: `commerce-org-supplier-${supplierId}-items`,
    label: 'item',
    query: supplierItemsTableQuery,
    enableRowSelection: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: ORG_SUPPLIER_ITEMS_TABLE_KEY(supplierId) }),
  });
  const { table: linkedItemsTable } = supplierItemsTable;

  return (
    <>
      <DataTable
        table={supplierItemsTable}
        mode="tab"
        permission={ORG_SUPPLIERS.items.view}
        searchConfig={{
          columns: [
            { id: 'inventoryItemName', label: 'Item name' },
            ...(isInternal
              ? []
              : [
                  { id: 'supplierItemCode', label: 'Supplier item code' },
                  { id: 'supplierItemName', label: 'Supplier item name' },
                ]),
            { id: 'uomSymbol', label: 'UOM' },
          ],
          searchAll: true,
        }}
        filters={[
          <ValueFilter
            key="defaultLeadTimeDays"
            name="defaultLeadTimeDays"
            label="Default Lead Time (days)"
            fieldType="number"
          />,
          <ValueFilter key="minOrderQuantity" name="minOrderQuantity" label="Min Order" fieldType="number" />,
          <SelectFilter
            key="isPreferred"
            name="isPreferred"
            label="Preferred"
            options={[
              { label: 'Preferred at a site', value: 'true' },
              { label: 'Not preferred anywhere', value: 'false' },
            ]}
          />,
        ]}
        selectActions={(rows) => (
          <>
            <Button
              size="sm"
              variant="outline"
              permission={ORG_SUPPLIERS.items.edit}
              startAdornment={<Boxes className="size-4" />}
              onClick={() => setMinOrderDialog.open(rows.map((r) => r.original.id))}
            >
              Set Min Order
            </Button>
            <Button
              size="sm"
              variant="outline"
              permission={ORG_SUPPLIERS.items.edit}
              startAdornment={<Clock className="size-4" />}
              onClick={() => setDefaultLeadTimeDialog.open(rows.map((r) => r.original.id))}
            >
              Set Default Lead Time
            </Button>
          </>
        )}
        toolbarActions={{
          actions: (
            <Button shortcut="n" size="sm" permission={ORG_SUPPLIERS.items.add} onClick={addItemDialog.open}>
              <Plus className="mr-2 size-4" />
              Add Item
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: ClipboardList,
          title: 'No linked items',
          description:
            'Link the inventory items this supplier sells; purchasing organizations set them up at their sites.',
        }}
      />

      <Dialog
        handle={addItemDialog}
        className="max-w-3xl"
        icon={Truck}
        title="Add Supplier Item"
        description="Link an inventory item this supplier sells."
        content={(close) => (
          <AddSupplierItemDialog supplierId={supplierId} isInternal={isInternal} onSuccess={close} onCancel={close} />
        )}
      />

      <Dialog
        handle={setMinOrderDialog}
        icon={Boxes}
        title="Set Minimum Order"
        description={(ids) =>
          `Set the least the supplier sells per order for ${pluralize('selected item', ids.length, true)}.`
        }
        render={(close, ids) => (
          <SetSupplierItemMinOrderDialog
            supplierId={supplierId}
            supplierItemIds={ids}
            onSuccess={() => {
              close();
              linkedItemsTable.resetRowSelection();
            }}
            onCancel={close}
          />
        )}
      />

      <Dialog
        handle={setDefaultLeadTimeDialog}
        icon={Clock}
        title="Set Default Lead Time"
        description={(ids) =>
          `Set the default lead time for ${pluralize('selected item', ids.length, true)}; sites with their own lead time keep it.`
        }
        render={(close, ids) => (
          <SetSupplierItemDefaultLeadTimeDialog
            supplierId={supplierId}
            supplierItemIds={ids}
            onSuccess={() => {
              close();
              linkedItemsTable.resetRowSelection();
            }}
            onCancel={close}
          />
        )}
      />
    </>
  );
};

interface ItemRowActionsProps {
  supplierId: string;
  isInternal: boolean;
  item: SupplierItemTableRow;
}

// Edit the supplier item, its unit fixed once it is priced, or delete it while it has never been priced
const ItemRowActions = ({ supplierId, isInternal, item }: ItemRowActionsProps) => {
  const deleteMutation = useUnlinkSupplierItem(supplierId);
  return (
    <RowActions
      actions={[
        {
          id: 'edit',
          icon: Pencil,
          label: 'Edit',
          permission: ORG_SUPPLIERS.items.edit,
          dialog: {
            title: 'Edit Supplier Item',
            description: "Update the supplier's code, unit, minimum order and lead time for this item.",
            content: (close) => (
              <UpdateSupplierItemDialog
                supplierId={supplierId}
                isInternal={isInternal}
                item={item}
                unitLocked={item.priceCount > 0}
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
          variant: 'destructive',
          permission: ORG_SUPPLIERS.items.delete,
          disabled: !item.canDelete,
          disabledTip: `This item has ${pluralize('price', item.priceCount, true)} across ${pluralize('purchasing organization', item.pricedPurchasingOrgCount, true)}; price history is kept, so only an item that was never priced can be deleted.`,
          confirm: {
            title: `Delete "${item.inventoryItemName}" (${item.uomSymbol}) from this supplier?`,
            description: 'Its setup at every site is deleted too. The inventory item itself is kept.',
            confirmLabel: 'Delete',
            variant: 'destructive',
          },
          onClick: () => deleteMutation.mutateAsync(item.id),
        },
      ]}
    />
  );
};
