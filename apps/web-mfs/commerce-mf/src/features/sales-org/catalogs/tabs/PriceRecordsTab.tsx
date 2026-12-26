import { useQueryClient } from '@tanstack/react-query';
import { SO_CATALOGS } from '@vritti/commerce-permissions/catalogs';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  DateCell,
  NumberCell,
  type RowAction,
  RowActions,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  SO_CATALOG_PRICE_RECORDS_TABLE_KEY,
  useCatalogPriceRecordsTable,
  useDeleteCatalogPriceRecord,
} from '@/hooks/sales-org/catalogs';
import type { CatalogData, CatalogPriceRecordData } from '@/schemas/catalogs';
import { AddPriceRecordDialog, EditPriceRecordDialog } from '../forms/PriceRecordDialog';

// Who a record is for: its customer, site and price list, whichever it is keyed by
function buyerOf(record: CatalogPriceRecordData): string {
  const names = [record.partyName, record.siteName, record.priceListName].filter(Boolean);
  return names.length > 0 ? names.join(' · ') : 'Everyone';
}

// What a record is for: its item, category, tax class and the places it ships between, whichever it is keyed by
function itemOf(record: CatalogPriceRecordData): string {
  const item = record.variantCode
    ? record.offeringName
      ? `${record.offeringName} (${record.variantCode})`
      : record.variantCode
    : undefined;
  const from = record.departureRegion ? record.departureRegion : record.departureCountryCode;
  const to = record.destinationRegion ? record.destinationRegion : record.destinationCountryCode;
  const route = from || to ? `${from ? from : 'anywhere'} → ${to ? to : 'anywhere'}` : undefined;
  const names = [item, record.categoryName, record.taxClassName, route].filter(Boolean);
  return names.length > 0 ? names.join(' · ') : 'Everything';
}

// The values a catalog's pricing scheme reads: prices, discounts and surcharges, each for a buyer and an item level
export const PriceRecordsTab: React.FC<{ catalog: CatalogData }> = ({ catalog }) => {
  const queryClient = useQueryClient();
  const tableQuery = useCatalogPriceRecordsTable(catalog.id);
  const addDialog = useDialog();
  const deleteMutation = useDeleteCatalogPriceRecord();

  const columns = useMemo<ColumnDef<CatalogPriceRecordData>[]>(
    () => [
      { accessorKey: 'priceElementName', header: 'Price Element', enableSorting: true },
      { id: 'buyer', header: 'For', cell: ({ row }) => buyerOf(row.original), enableSorting: false },
      { id: 'item', header: 'Applies To', cell: ({ row }) => itemOf(row.original), enableSorting: false },
      {
        id: 'value',
        header: 'Value',
        cell: ({ row }) =>
          row.original.percent === null ? (
            <span className="inline-flex items-center gap-1">
              <CurrencyCell value={row.original.amount} />
              <span className="text-xs text-muted-foreground">
                per {row.original.perQuantity === 1 ? '' : <NumberCell value={row.original.perQuantity} />}{' '}
                {row.original.uomSymbol}
              </span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5">
              <NumberCell value={row.original.percent} />%
            </span>
          ),
        enableSorting: false,
      },
      {
        id: 'scales',
        header: 'Scales',
        cell: ({ row }) => <NumberCell value={row.original.scales.length} />,
        enableSorting: false,
      },
      {
        accessorKey: 'validFrom',
        header: 'Valid From',
        cell: ({ row }) => <DateCell value={row.original.validFrom} />,
        enableSorting: true,
      },
      {
        accessorKey: 'validTo',
        header: 'Valid To',
        cell: ({ row }) => <DateCell value={row.original.validTo} />,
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
              permission: SO_CATALOGS.priceRecords.edit,
              dialog: {
                title: 'Edit Price Record',
                description: `${r.priceElementName} for ${buyerOf(r)}, on ${itemOf(r)}.`,
                className: 'max-w-2xl',
                content: (close) => (
                  <EditPriceRecordDialog catalog={catalog} record={r} onSuccess={close} onCancel={close} />
                ),
              },
            },
            {
              id: 'delete',
              icon: Trash2,
              label: 'Delete',
              variant: 'destructive',
              permission: SO_CATALOGS.priceRecords.delete,
              confirm: {
                title: `Delete this ${r.priceElementName} record?`,
                description: `${r.priceElementName} for ${buyerOf(r)}, on ${itemOf(r)}, will be permanently removed. This action cannot be undone.`,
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
    [catalog, deleteMutation],
  );

  const table = useDataTable({
    columns,
    slug: 'commerce-so-catalog-price-records',
    label: 'price record',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: SO_CATALOG_PRICE_RECORDS_TABLE_KEY(catalog.id) }),
  });

  return (
    <>
      <DataTable
        table={table}
        mode="tab"
        permission={SO_CATALOGS.priceRecords.view}
        searchConfig={{
          columns: [
            { id: 'priceElementName', label: 'Price Element' },
            { id: 'variantCode', label: 'Item Code' },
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
              permission={SO_CATALOGS.priceRecords.add}
            >
              Add Price Record
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Tag,
          title: 'No price records',
          description: `Add the prices, discounts and surcharges ${catalog.pricingSchemeName} reads.`,
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Tag}
        title="Add Price Record"
        description={`A value ${catalog.pricingSchemeName} reads when it prices an item.`}
        className="max-w-2xl"
        content={(close) => <AddPriceRecordDialog catalog={catalog} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
