import { useQueryClient } from '@tanstack/react-query';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { useFormatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { Layers2, Pencil, Trash2, Truck } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { ScopeBadge, ScopedValue, UnitPrice } from '@/components/purchasing-data/PurchasingDataCells';
import {
  INVENTORY_ITEM_PURCHASING_DATA_KEY,
  useDeletePurchasingData,
  usePurchasingDataTable,
} from '@/hooks/site/inventory-items';
import {
  PURCHASING_DATA_SET_HERE_LABELS,
  PurchasingDataSetHereValues,
  type SupplierItemPurchasingDataRow,
} from '@/schemas/suppliers';
import { PurchasingOrganizationFilter } from '@/selectors/purchasing-organization';
import { SitePurchasingDataDialog } from './forms/SitePurchasingDataDialog';

const SET_HERE_OPTIONS = Object.values(PurchasingDataSetHereValues).map((value) => ({
  value,
  label: PURCHASING_DATA_SET_HERE_LABELS[value],
}));

interface PurchasingDataTabProps {
  inventoryItemId: string;
}

// The item's supplier items with their price, lead time and order quantities at the site in one purchasing org serving it,
// each term labelled with the scope it comes from; the site sets its own lead time and order quantities here
export const PurchasingDataTab: React.FC<PurchasingDataTabProps> = ({ inventoryItemId }) => {
  const queryClient = useQueryClient();
  const fmt = useFormatters();
  const dataQuery = usePurchasingDataTable(inventoryItemId);
  // The purchasing org the rows on screen were read in (the server's copy of the table's context)
  const readIn = dataQuery.data?.state.filters.context.find(
    (condition) => condition.field === 'purchasingOrganization',
  )?.value;
  const purchasingOrganizationId = typeof readIn === 'string' && readIn ? readIn : undefined;

  const columns = useMemo<ColumnDef<SupplierItemPurchasingDataRow>[]>(
    () => [
      {
        accessorKey: 'supplierName',
        header: 'Supplier',
        size: 240,
        meta: { grow: true },
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-medium">{row.original.supplierName}</span>
            <span className="text-xs text-muted-foreground">{row.original.supplierCode}</span>
          </div>
        ),
      },
      {
        id: 'supplierItem',
        header: 'Supplier Item',
        columns: [
          {
            accessorKey: 'supplierItemCode',
            header: 'Code',
            size: 140,
            cell: ({ row }) => <StringCell value={row.original.supplierItemCode} mono />,
          },
          {
            accessorKey: 'supplierItemName',
            header: 'Name',
            size: 160,
            cell: ({ row }) => (
              <StringCell value={row.original.supplierItemName} className="line-clamp-2 break-words" />
            ),
          },
        ],
      },
      {
        id: 'price',
        header: 'Price',
        columns: [
          {
            accessorKey: 'unitPrice',
            header: 'Supplier Unit',
            size: 170,
            enableSorting: false,
            cell: ({ row }) => <UnitPrice price={row.original.unitPrice} uomSymbol={row.original.uomSymbol} />,
          },
          {
            accessorKey: 'displayUnitPrice',
            header: 'Display Unit',
            size: 170,
            enableSorting: false,
            cell: ({ row }) => (
              <UnitPrice price={row.original.displayUnitPrice} uomSymbol={row.original.displayUomSymbol} />
            ),
          },
        ],
      },
      {
        id: 'orderingTerms',
        header: 'Ordering Terms',
        columns: [
          {
            accessorKey: 'leadTimeDays',
            header: 'Lead Time',
            size: 140,
            enableSorting: false,
            cell: ({ row }) => (
              <div className="flex flex-col items-center gap-1">
                <ScopedValue scope={row.original.leadTimeScope} isSet={row.original.leadTimeDays !== null}>
                  {row.original.leadTimeDays !== null && pluralize('day', row.original.leadTimeDays, true)}
                </ScopedValue>
                {row.original.leadTimeDays !== null && (
                  <ScopeBadge scope={row.original.leadTimeScope} name={row.original.leadTimeScopeName} isSet />
                )}
              </div>
            ),
          },
          {
            accessorKey: 'minOrderQuantity',
            header: 'Min Order',
            size: 140,
            enableSorting: false,
            cell: ({ row }) => (
              <div className="flex flex-col items-center gap-1">
                <ScopedValue scope={row.original.minOrderScope} isSet={row.original.minOrderQuantity !== null}>
                  {row.original.minOrderQuantity !== null &&
                    `${fmt.number(row.original.minOrderQuantity).primary} ${row.original.uomSymbol}`}
                </ScopedValue>
                {row.original.minOrderQuantity !== null && (
                  <ScopeBadge scope={row.original.minOrderScope} name={row.original.minOrderScopeName} isSet />
                )}
              </div>
            ),
          },
          {
            accessorKey: 'orderMultiple',
            header: 'Multiples of',
            size: 140,
            enableSorting: false,
            cell: ({ row }) => (
              <div className="flex flex-col items-center gap-1">
                <ScopedValue scope={row.original.orderMultipleScope} isSet={row.original.orderMultiple !== null}>
                  {row.original.orderMultiple !== null &&
                    `${fmt.number(row.original.orderMultiple).primary} ${row.original.uomSymbol}`}
                </ScopedValue>
                {row.original.orderMultiple !== null && (
                  <ScopeBadge
                    scope={row.original.orderMultipleScope}
                    name={row.original.orderMultipleScopeName}
                    isSet
                  />
                )}
              </div>
            ),
          },
        ],
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) =>
          purchasingOrganizationId && (
            <PurchasingDataRowActions
              inventoryItemId={inventoryItemId}
              purchasingOrganizationId={purchasingOrganizationId}
              entry={row.original}
            />
          ),
      },
    ],
    [inventoryItemId, purchasingOrganizationId, fmt],
  );

  const dataTable = useDataTable({
    columns,
    query: dataQuery,
    slug: `commerce-site-inventory-item-${inventoryItemId}-purchasing-data`,
    label: 'supplier item',
    getRowId: (row) => row.supplierItemId,
    enableRowSelection: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: INVENTORY_ITEM_PURCHASING_DATA_KEY(inventoryItemId) }),
  });

  return (
    <DataTable
      table={dataTable}
      mode="tab"
      permission={SITE_INVENTORY_ITEMS.purchasingData.view}
      contextBar={
        <PurchasingOrganizationFilter
          name="purchasingOrganization"
          label="Purchasing Org"
          mode="context"
          clearable={false}
          selectFirst
        />
      }
      searchConfig={{
        columns: [
          { id: 'supplierName', label: 'Supplier' },
          { id: 'supplierCode', label: 'Supplier code' },
          { id: 'supplierItemCode', label: 'Item code' },
          { id: 'supplierItemName', label: 'Item name' },
        ],
        searchAll: true,
      }}
      filters={[<SelectFilter key="setHere" name="setHere" label="Set Here" options={SET_HERE_OPTIONS} multiple />]}
      emptyStateConfig={{
        icon: Truck,
        title: purchasingOrganizationId ? 'No supplier items' : 'No purchasing organization',
        description: purchasingOrganizationId
          ? 'No supplier sells this item yet.'
          : 'This site is not added to a purchasing organization yet.',
      }}
    />
  );
};

interface PurchasingDataRowActionsProps {
  inventoryItemId: string;
  purchasingOrganizationId: string;
  entry: SupplierItemPurchasingDataRow;
}

// Give the supplier item the site's own lead time and order quantities, edit them, or remove them so the purchasing org's
// apply
const PurchasingDataRowActions: React.FC<PurchasingDataRowActionsProps> = ({
  inventoryItemId,
  purchasingOrganizationId,
  entry,
}) => {
  const deleteMutation = useDeletePurchasingData(inventoryItemId, entry.supplierItemId);
  return (
    <RowActions
      actions={[
        {
          id: 'edit',
          icon: entry.hasOwnValues ? Pencil : Layers2,
          label: entry.hasOwnValues ? 'Edit' : 'Override',
          permission: SITE_INVENTORY_ITEMS.purchasingData.edit,
          dialog: {
            title: entry.hasOwnValues ? 'Edit Purchasing Data' : 'Override Purchasing Data',
            description: `${entry.supplierName}'s lead time and order quantities for ${entry.inventoryItemName} at this site.`,
            content: (close) => (
              <SitePurchasingDataDialog
                inventoryItemId={inventoryItemId}
                purchasingOrganizationId={purchasingOrganizationId}
                entry={entry}
                onSuccess={close}
                onCancel={close}
              />
            ),
          },
        },
        {
          id: 'remove',
          icon: Trash2,
          label: 'Remove for This Site',
          variant: 'destructive',
          permission: SITE_INVENTORY_ITEMS.purchasingData.edit,
          disabled: !entry.hasOwnValues,
          disabledTip: 'This site sets nothing of its own for this supplier item.',
          confirm: {
            title: 'Remove for this site?',
            description: "The site's own lead time and order quantities are removed; the purchasing org's apply.",
            confirmLabel: 'Remove',
            variant: 'destructive',
          },
          onClick: () => deleteMutation.mutateAsync({ purchasingOrganizationId }),
        },
      ]}
    />
  );
};
