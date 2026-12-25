import { useQueryClient } from '@tanstack/react-query';
import { SO_CATALOGS } from '@vritti/commerce-permissions/catalogs';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  CurrencyCell,
  DataTable,
  getSelectionColumn,
  type RowAction,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { FolderPlus, ListPlus, MapPin, Package, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  SO_CATALOG_LISTINGS_TABLE_KEY,
  useAddAllCatalogListings,
  useBulkRemoveCatalogListings,
  useCatalogListingsTable,
  useDeleteCatalogListing,
  useSetCatalogListingActive,
} from '@/hooks/sales-org/catalogs';
import type { CatalogData, CatalogListingData } from '@/schemas/catalogs';
import {
  AddCategoryListingsDialog,
  AddVariantListingDialog,
  ListingDeliveringSiteDialog,
} from '../forms/ListingDialogs';

// What a catalog sells: one listing per variant, each with the site it ships from by default
export const ListingsTab: React.FC<{ catalog: CatalogData }> = ({ catalog }) => {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const tableQuery = useCatalogListingsTable(catalog.id);
  const variantDialog = useDialog();
  const categoryDialog = useDialog();
  const setActiveMutation = useSetCatalogListingActive();
  const deleteMutation = useDeleteCatalogListing();
  const bulkRemoveMutation = useBulkRemoveCatalogListings();
  const addAllMutation = useAddAllCatalogListings();

  const columns = useMemo<ColumnDef<CatalogListingData>[]>(
    () => [
      getSelectionColumn<CatalogListingData>(),
      { accessorKey: 'offeringName', header: 'Product', enableSorting: true },
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => <StringCell value={row.original.code} mono />,
        enableSorting: true,
      },
      {
        id: 'mrp',
        header: 'MRP',
        cell: ({ row }) => <CurrencyCell value={row.original.mrp} />,
        enableSorting: false,
      },
      {
        accessorKey: 'deliveringSiteName',
        header: 'Ships From',
        cell: ({ row }) => <StringCell value={row.original.deliveringSiteName} />,
        enableSorting: false,
      },
      {
        accessorKey: 'isActive',
        header: 'On Sale',
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <StatusSwitch
              checked={row.original.isActive}
              permission={SO_CATALOGS.listings.edit}
              isLoading={setActiveMutation.isPending && setActiveMutation.variables?.id === row.original.id}
              onCheckedChange={(isActive) => setActiveMutation.mutate({ id: row.original.id, isActive })}
              ariaLabel={`Put ${row.original.code} on sale`}
            />
            {row.original.isActive && !row.original.isSellable && <Badge variant="outline">Variant inactive</Badge>}
          </div>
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
              id: 'delivering-site',
              icon: MapPin,
              label: 'Set Delivering Site',
              permission: SO_CATALOGS.listings.edit,
              dialog: {
                title: 'Delivering Site',
                description: `The site ${r.code} ships from unless the shopper chose a store.`,
                content: (close) => <ListingDeliveringSiteDialog listing={r} onSuccess={close} onCancel={close} />,
              },
            },
            {
              id: 'remove',
              icon: Trash2,
              label: 'Remove',
              variant: 'destructive',
              permission: SO_CATALOGS.listings.delete,
              confirm: {
                title: `Remove "${r.code}"?`,
                description: `${r.code} will no longer be sold from ${catalog.name}. Its price records stay.`,
                confirmLabel: 'Remove',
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
    [catalog.name, deleteMutation, setActiveMutation],
  );

  const table = useDataTable({
    columns,
    slug: 'commerce-so-catalog-listings',
    label: 'listing',
    query: tableQuery,
    enableRowSelection: true,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: SO_CATALOG_LISTINGS_TABLE_KEY(catalog.id) }),
  });

  const listAll = () =>
    confirm({
      title: 'List every active variant?',
      description: `Every active variant of the organization will be listed in ${catalog.name}. Those already listed are left as they are.`,
      confirmLabel: 'List All',
      onConfirm: () => addAllMutation.mutateAsync(catalog.id),
    });

  return (
    <>
      <DataTable
        table={table}
        mode="tab"
        permission={SO_CATALOGS.listings.view}
        searchConfig={{
          columns: [
            { id: 'offeringName', label: 'Product' },
            { id: 'code', label: 'Code' },
          ],
          searchAll: true,
        }}
        selectActions={(rows) => (
          <Button
            size="sm"
            variant="destructive"
            permission={SO_CATALOGS.listings.delete}
            startAdornment={<Trash2 className="size-4" />}
            isLoading={bulkRemoveMutation.isPending}
            onClick={() =>
              bulkRemoveMutation.mutate(
                { catalogId: catalog.id, ids: rows.map((row) => row.original.id) },
                { onSuccess: () => table.table.resetRowSelection() },
              )
            }
          >
            Remove
          </Button>
        )}
        toolbarActions={{
          actions: (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                startAdornment={<ListPlus className="size-4" />}
                onClick={listAll}
                isLoading={addAllMutation.isPending}
                permission={SO_CATALOGS.listings.add}
              >
                List All
              </Button>
              <Button
                size="sm"
                variant="outline"
                startAdornment={<FolderPlus className="size-4" />}
                onClick={categoryDialog.open}
                permission={SO_CATALOGS.listings.add}
              >
                List Category
              </Button>
              <Button
                shortcut="n"
                size="sm"
                startAdornment={<Plus className="size-4" />}
                onClick={variantDialog.open}
                permission={SO_CATALOGS.listings.add}
              >
                List Variant
              </Button>
            </div>
          ),
        }}
        emptyStateConfig={{
          icon: Package,
          title: 'Nothing listed',
          description: 'List variants one by one, by category, or all at once.',
        }}
      />

      <Dialog
        handle={variantDialog}
        icon={Package}
        title="List Variant"
        description={`Sell one more variant from ${catalog.name}.`}
        content={(close) => <AddVariantListingDialog catalogId={catalog.id} onSuccess={close} onCancel={close} />}
      />
      <Dialog
        handle={categoryDialog}
        icon={FolderPlus}
        title="List Category"
        description={`List every active variant of one category in ${catalog.name}.`}
        content={(close) => <AddCategoryListingsDialog catalogId={catalog.id} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
