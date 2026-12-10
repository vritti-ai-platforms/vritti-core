import { useQueryClient } from '@tanstack/react-query';
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, NumberCell, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Building2, ListChecks, Pencil, Plus, Timer, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { SourceValidityCell } from '@/components/suppliers/SourceValidityCell';
import { useSetItemSiteSupplierItemsRequired } from '@/hooks/purchasing-org/purchases';
import {
  PO_SUPPLIER_SOURCE_LIST_TABLE_KEY,
  useDeleteSupplierSiteItem,
  useSupplierSourceListTable,
} from '@/hooks/purchasing-org/suppliers';
import type { SupplierSourceListRow } from '@/schemas/suppliers';
import { SupplierItemFilter } from '@/selectors/supplier-item';
import { AddSourceListEntryDialog } from './forms/AddSourceListEntryDialog';
import { EditSourceListEntryDialog } from './forms/EditSourceListEntryDialog';
import { PurchasingDataDialog } from './forms/PurchasingDataDialog';

interface SourceListTabProps {
  supplierId: string;
}

// The sites of the purchasing organization whose source list carries the supplier's items, with the lead time and minimum
// order in force at each; the item filter narrows them to one item
export const SourceListTab: React.FC<SourceListTabProps> = ({ supplierId }) => {
  const queryClient = useQueryClient();
  const addDialog = useDialog();
  const sourceListQuery = useSupplierSourceListTable(supplierId);

  const columns = useMemo<ColumnDef<SupplierSourceListRow>[]>(
    () => [
      {
        accessorKey: 'inventoryItemName',
        header: 'Item',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.inventoryItemName}</span>
            <span className="text-xs text-muted-foreground">{row.original.uomSymbol}</span>
          </div>
        ),
      },
      {
        accessorKey: 'siteName',
        header: 'Site',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span>{row.original.siteName}</span>
            <span className="font-mono text-xs text-muted-foreground">{row.original.siteCode}</span>
          </div>
        ),
      },
      {
        accessorKey: 'isPreferred',
        header: 'Preferred',
        cell: ({ row }) => (row.original.isPreferred ? <Badge variant="success">Preferred</Badge> : '—'),
      },
      {
        accessorKey: 'isBlocked',
        header: 'Blocked',
        cell: ({ row }) => (row.original.isBlocked ? <Badge variant="destructive">Blocked</Badge> : '—'),
      },
      {
        id: 'validity',
        header: 'Valid',
        enableSorting: false,
        cell: ({ row }) => <SourceValidityCell validFrom={row.original.validFrom} validTo={row.original.validTo} />,
      },
      {
        accessorKey: 'leadTimeDays',
        header: 'Lead Time (days)',
        enableSorting: false,
        cell: ({ row }) => <NumberCell value={row.original.leadTimeDays} />,
      },
      {
        accessorKey: 'minOrderQuantity',
        header: 'Min Order',
        enableSorting: false,
        cell: ({ row }) => <NumberCell value={row.original.minOrderQuantity} />,
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => <SourceListRowActions supplierId={supplierId} entry={row.original} />,
      },
    ],
    [supplierId],
  );

  const sourceListTable = useDataTable({
    columns,
    query: sourceListQuery,
    slug: `commerce-po-supplier-${supplierId}-source-list`,
    label: 'source list entry',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PO_SUPPLIER_SOURCE_LIST_TABLE_KEY(supplierId) }),
  });

  const addAction = (
    <Button
      size="sm"
      permission={PO_SUPPLIERS.siteItems.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add to Source List
    </Button>
  );

  return (
    <>
      <DataTable
        table={sourceListTable}
        mode="tab"
        permission={PO_SUPPLIERS.siteItems.view}
        contextBar={<SupplierItemFilter mode="context" label="Item" placeholder="All items" supplierId={supplierId} />}
        searchConfig={{ columns: [{ id: 'inventoryItemName', label: 'Item' }], searchAll: true }}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: Building2,
          title: 'Not on any source list',
          description: "Add one of the supplier's items to a site's source list to let the site order it.",
          action: addAction,
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Building2}
        title="Add to Source List"
        description="Let a site of the purchasing organization order one of the supplier's items."
        content={(close) => <AddSourceListEntryDialog supplierId={supplierId} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};

interface SourceListRowActionsProps {
  supplierId: string;
  entry: SupplierSourceListRow;
}

// Edit, purchasing data at the entry's site or every site, whether the site buys the item only from its source list, and
// remove on one source list entry
const SourceListRowActions: React.FC<SourceListRowActionsProps> = ({ supplierId, entry }) => {
  const deleteMutation = useDeleteSupplierSiteItem(supplierId, entry.supplierItemId);
  const requiredMutation = useSetItemSiteSupplierItemsRequired();
  const required = entry.supplierItemsRequired === true;

  const purchasingData = (siteId: string | null) => (close: () => void) => (
    <PurchasingDataDialog
      supplierId={supplierId}
      itemId={entry.supplierItemId}
      siteId={siteId}
      uomSymbol={entry.uomSymbol}
      onSuccess={close}
      onCancel={close}
    />
  );

  return (
    <RowActions
      actions={[
        {
          id: 'edit',
          icon: Pencil,
          label: 'Edit',
          permission: PO_SUPPLIERS.siteItems.edit,
          dialog: {
            title: 'Edit Source List Entry',
            description: `How ${entry.siteName} buys ${entry.inventoryItemName} from this supplier.`,
            content: (close) => (
              <EditSourceListEntryDialog
                supplierId={supplierId}
                itemId={entry.supplierItemId}
                supplierSiteItem={entry}
                onSuccess={close}
                onCancel={close}
              />
            ),
          },
        },
        {
          id: 'purchasing-data-site',
          icon: Timer,
          label: 'Purchasing Data (this site)',
          permission: PO_SUPPLIERS.items.edit,
          dialog: {
            title: 'Purchasing Data',
            description: `${entry.inventoryItemName}'s lead time and minimum order at ${entry.siteName}.`,
            content: purchasingData(entry.siteId),
          },
        },
        {
          id: 'purchasing-data-every-site',
          icon: Timer,
          label: 'Purchasing Data (every site)',
          permission: PO_SUPPLIERS.items.edit,
          dialog: {
            title: 'Purchasing Data',
            description: `${entry.inventoryItemName}'s lead time and minimum order at every site.`,
            content: purchasingData(null),
          },
        },
        {
          id: 'source-list-only',
          icon: ListChecks,
          label: required ? "Follow the Site's Rule" : 'Buy Only From Source List',
          permission: PO_PURCHASES.settings.edit,
          disabled: entry.siteSupplierItemsRequired || entry.supplierItemsRequired === null,
          disabledTip: entry.siteSupplierItemsRequired
            ? `${entry.siteName} buys every item only from its source list.`
            : `${entry.siteName} doesn't carry ${entry.inventoryItemName}.`,
          confirm: required
            ? {
                title: `Let ${entry.siteName} buy ${entry.inventoryItemName} from any supplier?`,
                description: `${entry.siteName}'s own rule decides whether it buys ${entry.inventoryItemName} only from its source list.`,
                confirmLabel: "Follow the Site's Rule",
              }
            : {
                title: `Buy ${entry.inventoryItemName} only from the source list?`,
                description: `${entry.siteName} can then order ${entry.inventoryItemName} only from suppliers on its source list that are in force and not blocked.`,
                confirmLabel: 'Source List Only',
              },
          onClick: () =>
            requiredMutation.mutate({
              inventoryItemId: entry.inventoryItemId,
              siteId: entry.siteId,
              required: !required,
            }),
        },
        {
          id: 'remove',
          icon: Trash2,
          label: 'Remove',
          variant: 'destructive',
          permission: PO_SUPPLIERS.siteItems.delete,
          confirm: {
            title: `Remove ${entry.inventoryItemName} from ${entry.siteName}'s source list?`,
            description: 'The site may still order it from this supplier unless its rules require the source list.',
            confirmLabel: 'Remove',
            variant: 'destructive',
          },
          onClick: () => deleteMutation.mutate(entry.id),
        },
      ]}
    />
  );
};
