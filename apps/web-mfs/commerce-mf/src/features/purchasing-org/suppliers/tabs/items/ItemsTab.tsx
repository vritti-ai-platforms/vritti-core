import { useQueryClient } from '@tanstack/react-query';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  getSelectionColumn,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDataDialog, useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { Boxes, Building2, Clock, Layers2, Pencil, Timer, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { ScopeBadge, ScopedValue } from '@/components/purchasing-data/PurchasingDataCells';
import {
  PO_SUPPLIER_ITEMS_TABLE_KEY,
  useDeleteSupplierItems,
  useSupplierItemsTable,
} from '@/hooks/purchasing-org/suppliers';
import {
  PURCHASING_DATA_SET_HERE_LABELS,
  PurchasingDataScopeValues,
  PurchasingDataSetHereValues,
  type PurchasingDataTarget,
  type SupplierItemPurchasingDataRow,
} from '@/schemas/suppliers';
import { SiteFilter } from '@/selectors/site';
import { PurchasingDataDialog } from './forms/PurchasingDataDialog';
import { SetPurchasingDataEverySiteDialog } from './forms/SetPurchasingDataEverySiteDialog';
import { SetPurchasingDataLeadTimeDialog } from './forms/SetPurchasingDataLeadTimeDialog';
import { SetPurchasingDataOrderQuantitiesDialog } from './forms/SetPurchasingDataOrderQuantitiesDialog';

const SET_HERE_OPTIONS = Object.values(PurchasingDataSetHereValues).map((value) => ({
  value,
  label: PURCHASING_DATA_SET_HERE_LABELS[value],
}));

const targetOf = (entry: SupplierItemPurchasingDataRow): PurchasingDataTarget => ({
  supplierItemId: entry.supplierItemId,
  siteId: entry.siteId,
});

const everySiteTargetOf = (entry: SupplierItemPurchasingDataRow): PurchasingDataTarget => ({
  supplierItemId: entry.supplierItemId,
  siteId: null,
});

// Whether the purchasing org sets a value for every site: the site falls back to it
const setsEverySite = (entry: SupplierItemPurchasingDataRow) =>
  entry.fallbackLeadTimeScope === PurchasingDataScopeValues.PURCHASING_ORG ||
  entry.fallbackMinOrderScope === PurchasingDataScopeValues.PURCHASING_ORG ||
  entry.fallbackOrderMultipleScope === PurchasingDataScopeValues.PURCHASING_ORG;

interface ItemsTabProps {
  supplierId: string;
}

// The items a bulk dialog is for, and how to clear their selection once it saves
interface PickedItems {
  targets: PurchasingDataTarget[];
  clear: () => void;
}

// Lists the supplier's items with the lead time, minimum order and order multiple in force at the picked site, each with the scope it
// comes from: the site's own, the purchasing org's for every site, or the organization's default
export const ItemsTab: React.FC<ItemsTabProps> = ({ supplierId }) => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const confirm = useConfirm();
  // each bulk dialog opens for the items ticked then, and clears the selection once it saves
  const leadTimeDialog = useDataDialog<PickedItems>();
  const orderQuantitiesDialog = useDataDialog<PickedItems>();
  const everySiteDialog = useDataDialog<PickedItems>();
  const itemsQuery = useSupplierItemsTable(supplierId);
  const deleteMutation = useDeleteSupplierItems(supplierId);

  const columns = useMemo<ColumnDef<SupplierItemPurchasingDataRow>[]>(
    () => [
      getSelectionColumn<SupplierItemPurchasingDataRow>(),
      {
        accessorKey: 'inventoryItemName',
        header: 'Item',
        size: 260,
        meta: { grow: true },
        cell: ({ row }) => (
          <div className="flex flex-col items-center">
            <span className="font-medium">{row.original.inventoryItemName}</span>
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              {row.original.uomSymbol}
              {row.original.supplierItemCode && <StringCell value={row.original.supplierItemCode} mono />}
            </span>
          </div>
        ),
      },
      {
        id: 'leadTime',
        header: 'Lead Time',
        columns: [
          {
            accessorKey: 'leadTimeDays',
            header: 'Days',
            size: 110,
            enableSorting: false,
            cell: ({ row }) => (
              <ScopedValue scope={row.original.leadTimeScope} isSet={row.original.leadTimeDays !== null}>
                {row.original.leadTimeDays !== null && pluralize('day', row.original.leadTimeDays, true)}
              </ScopedValue>
            ),
          },
          {
            accessorKey: 'leadTimeScope',
            header: 'Scope',
            size: 180,
            enableSorting: false,
            cell: ({ row }) => (
              <ScopeBadge
                scope={row.original.leadTimeScope}
                name={row.original.leadTimeScopeName}
                isSet={row.original.leadTimeDays !== null}
              />
            ),
          },
        ],
      },
      {
        id: 'minOrder',
        header: 'Min Order',
        columns: [
          {
            accessorKey: 'minOrderQuantity',
            header: 'Quantity',
            size: 120,
            enableSorting: false,
            cell: ({ row }) => (
              <ScopedValue scope={row.original.minOrderScope} isSet={row.original.minOrderQuantity !== null}>
                {row.original.minOrderQuantity !== null &&
                  `${fmt.number(row.original.minOrderQuantity).primary} ${row.original.uomSymbol}`}
              </ScopedValue>
            ),
          },
          {
            accessorKey: 'minOrderScope',
            header: 'Scope',
            size: 180,
            enableSorting: false,
            cell: ({ row }) => (
              <ScopeBadge
                scope={row.original.minOrderScope}
                name={row.original.minOrderScopeName}
                isSet={row.original.minOrderQuantity !== null}
              />
            ),
          },
        ],
      },
      {
        id: 'orderMultiple',
        header: 'Order in Multiples of',
        columns: [
          {
            accessorKey: 'orderMultiple',
            header: 'Quantity',
            size: 120,
            enableSorting: false,
            cell: ({ row }) => (
              <ScopedValue scope={row.original.orderMultipleScope} isSet={row.original.orderMultiple !== null}>
                {row.original.orderMultiple !== null &&
                  `${fmt.number(row.original.orderMultiple).primary} ${row.original.uomSymbol}`}
              </ScopedValue>
            ),
          },
          {
            accessorKey: 'orderMultipleScope',
            header: 'Scope',
            size: 180,
            enableSorting: false,
            cell: ({ row }) => (
              <ScopeBadge
                scope={row.original.orderMultipleScope}
                name={row.original.orderMultipleScopeName}
                isSet={row.original.orderMultiple !== null}
              />
            ),
          },
        ],
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => <ItemRowActions supplierId={supplierId} entry={row.original} />,
      },
    ],
    [supplierId, fmt],
  );

  const itemsTable = useDataTable({
    columns,
    query: itemsQuery,
    slug: `commerce-po-supplier-${supplierId}-items`,
    label: 'item',
    getRowId: (row) => row.supplierItemId,
    enableRowSelection: true,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PO_SUPPLIER_ITEMS_TABLE_KEY(supplierId) }),
  });

  const openBulk = (open: (picked: PickedItems) => void, rows: SupplierItemPurchasingDataRow[], clear: () => void) =>
    open({ targets: rows.map(targetOf), clear });
  const bulkDone = (close: () => void, picked: PickedItems) => () => {
    picked.clear();
    close();
  };

  return (
    <>
      <DataTable
        table={itemsTable}
        mode="tab"
        permission={PO_SUPPLIERS.items.view}
        contextBar={<SiteFilter name="site" label="Site" mode="context" clearable={false} selectFirst />}
        searchConfig={{ columns: [{ id: 'inventoryItemName', label: 'Item' }], searchAll: true }}
        filters={[<SelectFilter key="setHere" name="setHere" label="Set Here" options={SET_HERE_OPTIONS} multiple />]}
        selectActions={(_rows, selection) => (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              permission={PO_SUPPLIERS.items.edit}
              startAdornment={<Clock className="size-4" />}
              onClick={() => openBulk(leadTimeDialog.open, selection.rows, selection.clear)}
            >
              Set Lead Time
            </Button>
            <Button
              size="sm"
              variant="outline"
              permission={PO_SUPPLIERS.items.edit}
              startAdornment={<Boxes className="size-4" />}
              onClick={() => openBulk(orderQuantitiesDialog.open, selection.rows, selection.clear)}
            >
              Set Order Quantities
            </Button>
            <Button
              size="sm"
              variant="outline"
              permission={PO_SUPPLIERS.items.edit}
              startAdornment={<Building2 className="size-4" />}
              onClick={() => openBulk(everySiteDialog.open, selection.rows, selection.clear)}
            >
              Set for Every Site
            </Button>
            <Button
              size="sm"
              variant="destructive"
              permission={PO_SUPPLIERS.items.delete}
              startAdornment={<Trash2 className="size-4" />}
              disabled={!selection.rows.some((row) => row.hasOwnValues)}
              disabledTip="None of the picked items sets anything at this site."
              isLoading={deleteMutation.isPending}
              onClick={() => {
                void confirm({
                  title: `Remove ${pluralize('item', selection.count, true)} at this site?`,
                  description:
                    "Their lead time and order quantities at this site are removed; the purchasing org's or the organization's apply.",
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                  onConfirm: () =>
                    deleteMutation.mutateAsync(
                      { targets: selection.rows.map(targetOf) },
                      { onSuccess: () => selection.clear() },
                    ),
                });
              }}
            >
              Remove for This Site
            </Button>
            <Button
              size="sm"
              variant="destructive"
              permission={PO_SUPPLIERS.items.delete}
              startAdornment={<Trash2 className="size-4" />}
              disabled={!selection.rows.some(setsEverySite)}
              disabledTip="The purchasing org sets nothing for every site on the picked items."
              isLoading={deleteMutation.isPending}
              onClick={() => {
                void confirm({
                  title: `Remove ${pluralize('item', selection.count, true)} for every site?`,
                  description:
                    "The purchasing org's lead time and order quantities for every site are removed; sites that set none of their own fall back to the organization's.",
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                  onConfirm: () =>
                    deleteMutation.mutateAsync(
                      { targets: selection.rows.map(everySiteTargetOf) },
                      { onSuccess: () => selection.clear() },
                    ),
                });
              }}
            >
              Remove for Every Site
            </Button>
          </div>
        )}
        emptyStateConfig={{
          icon: Timer,
          title: 'No items',
          description: 'The supplier has no items yet.',
        }}
      />

      <Dialog
        handle={leadTimeDialog}
        icon={Clock}
        title="Set Lead Time"
        description="For the picked items at this site."
        render={(close, picked) => (
          <SetPurchasingDataLeadTimeDialog
            supplierId={supplierId}
            targets={picked.targets}
            onSuccess={bulkDone(close, picked)}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={orderQuantitiesDialog}
        icon={Boxes}
        title="Set Order Quantities"
        description="For the picked items at this site."
        render={(close, picked) => (
          <SetPurchasingDataOrderQuantitiesDialog
            supplierId={supplierId}
            targets={picked.targets}
            onSuccess={bulkDone(close, picked)}
            onCancel={close}
          />
        )}
      />
      <Dialog
        handle={everySiteDialog}
        icon={Building2}
        title="Set for Every Site"
        description="The purchasing org's values for the picked items, in force at every site that sets none of its own."
        render={(close, picked) => (
          <SetPurchasingDataEverySiteDialog
            supplierId={supplierId}
            supplierItemIds={picked.targets.map((target) => target.supplierItemId)}
            onSuccess={bulkDone(close, picked)}
            onCancel={close}
          />
        )}
      />
    </>
  );
};

interface ItemRowActionsProps {
  supplierId: string;
  entry: SupplierItemPurchasingDataRow;
}

// Override the item's purchasing data at the site, edit the override, edit the purchasing org's for every site, or
// remove either record so its values fall back
const ItemRowActions: React.FC<ItemRowActionsProps> = ({ supplierId, entry }) => {
  const deleteMutation = useDeleteSupplierItems(supplierId);
  return (
    <RowActions
      actions={[
        {
          id: 'edit',
          icon: entry.hasOwnValues ? Pencil : Layers2,
          label: entry.hasOwnValues ? 'Edit' : 'Override',
          permission: PO_SUPPLIERS.items.edit,
          dialog: {
            title: entry.hasOwnValues ? 'Edit Purchasing Data' : 'Override Purchasing Data',
            description: entry.hasOwnValues
              ? `${entry.inventoryItemName}'s own lead time and order quantities at this site.`
              : `Give ${entry.inventoryItemName} its own lead time and order quantities at this site.`,
            content: (close) => (
              <PurchasingDataDialog supplierId={supplierId} entry={entry} onSuccess={close} onCancel={close} />
            ),
          },
        },
        {
          id: 'every-site',
          icon: Building2,
          label: 'Set for Every Site',
          permission: PO_SUPPLIERS.items.edit,
          dialog: {
            title: 'Set for Every Site',
            description: `${entry.inventoryItemName}'s lead time and order quantities at every site of the purchasing org that sets none of its own.`,
            content: (close) => (
              <PurchasingDataDialog
                supplierId={supplierId}
                entry={entry}
                everySite
                onSuccess={close}
                onCancel={close}
              />
            ),
          },
        },
        {
          id: 'remove-site',
          icon: Trash2,
          label: 'Remove for This Site',
          variant: 'destructive',
          permission: PO_SUPPLIERS.items.delete,
          disabled: !entry.hasOwnValues,
          disabledTip: 'Nothing is set at this site.',
          confirm: {
            title: `Remove ${entry.inventoryItemName} at this site?`,
            description:
              "Its lead time and order quantities at this site are removed; the purchasing org's or the organization's apply.",
            confirmLabel: 'Remove',
            variant: 'destructive',
          },
          onClick: () => deleteMutation.mutateAsync({ targets: [targetOf(entry)] }),
        },
        {
          id: 'remove-every-site',
          icon: Trash2,
          label: 'Remove for Every Site',
          variant: 'destructive',
          permission: PO_SUPPLIERS.items.delete,
          disabled: !setsEverySite(entry),
          disabledTip: 'The purchasing org sets nothing for every site.',
          confirm: {
            title: `Remove ${entry.inventoryItemName} for every site?`,
            description:
              "The purchasing org's lead time and order quantities for every site are removed; sites that set none of their own fall back to the organization's.",
            confirmLabel: 'Remove',
            variant: 'destructive',
          },
          onClick: () => deleteMutation.mutateAsync({ targets: [everySiteTargetOf(entry)] }),
        },
      ]}
    />
  );
};
