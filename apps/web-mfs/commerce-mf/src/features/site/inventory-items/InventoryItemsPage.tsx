import { useQueryClient } from '@tanstack/react-query';
import { SITE_INVENTORY_ITEMS } from '@vritti/commerce-permissions/inventory-items';
import { useFeaturePaths } from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import { CurrencyFieldFilter } from '@vritti/quantum-ui/CurrencyField';
import {
  type ColumnDef,
  DataTable,
  getSelectionColumn,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { filter } from '@vritti/quantum-ui/filter';
import { useConfirm, useDataDialog, useDialog, useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { ValueFilter } from '@vritti/quantum-ui/ValueFilter';
import { Ban, CircleCheck, Eye, ListPlus, Package, PackagePlus, Pencil, Trash2, UsersRound } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { SiteStockCell } from '@/components/inventory-items/SiteStockCell';
import {
  INVENTORY_ITEMS_STOCK_TABLE_KEY,
  useBulkRemoveFromSite,
  useBulkUnblockSiteItems,
  useInventoryItemsStockTable,
  useRemoveFromSite,
  useSiteValuationDefault,
} from '@/hooks/site/inventory-items';
import {
  inventoryItemTypeOptions,
  type SiteStockTableItemData,
  StockStatusFilterValues,
  stockStatusFilterOptions,
} from '@/schemas/inventory-items';
import { PriceControlValues } from '@/schemas/item-valuation';
import { type BulkAddPricedItem, ReplenishmentMethodValues, SiteItemStatusValues } from '@/schemas/site-items';
import { CategoryFilter } from '@/selectors/category';
import { LocationFilter } from '@/selectors/location';
import { PurchasingGroupFilter } from '@/selectors/purchasing-group';
import { UomFilter } from '@/selectors/uom';
import { inventoryItemsPath } from '@/utils/featurePaths';
import { AddToSiteForm } from './forms/AddToSiteForm';
import { BulkAddToSiteForm, NO_PRICED_ITEMS } from './forms/BulkAddToSiteForm';
import { BulkBlockSiteItemsForm } from './forms/BulkBlockSiteItemsForm';
import { BulkSetPurchasingGroupForm } from './forms/BulkSetPurchasingGroupForm';
import { EditReplenishmentForm } from './forms/EditReplenishmentForm';

const IN_USE_TIP =
  'Still in use at this site: it holds stock of it, or it is on an open purchase, a purchase order with quantity still to come, a draft stock adjustment or goods receipt, or a transfer on its way in.';

// The organization's items with how this site carries them: the stock on hand against their levels, split by the
// locations holding it; an item is bought and stocked here only once it is added to the site
export const InventoryItemsPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const inventoryItemsStockTableQuery = useInventoryItemsStockTable();
  const addDialog = useDialog();
  const addItemsPath = inventoryItemsPath(useFeaturePaths(), 'add');
  const workspaceCurrency = useWorkspaceCurrency();
  // each bulk dialog opens for the items ticked then
  const bulkAddDialog = useDataDialog<BulkAddPricedItem[]>();
  // A legal entity that keeps standard prices has each added item's price typed, since no receipt sets it
  const valuationDefault = useSiteValuationDefault();
  const standardPrices = valuationDefault.data?.defaultPriceControl === PriceControlValues.STANDARD;
  const bulkUnblockMutation = useBulkUnblockSiteItems();
  const removeMutation = useRemoveFromSite();
  const bulkRemoveMutation = useBulkRemoveFromSite();
  const confirm = useConfirm();
  const blockDialog = useDataDialog<string[]>();
  const groupDialog = useDataDialog<{ inventoryItemIds: string[]; purchasingGroupId?: string }>();

  const openItem = useCallback((item: SiteStockTableItemData) => navigate(buildSlug(item.name, item.id)), [navigate]);

  const columns = useMemo<ColumnDef<SiteStockTableItemData>[]>(
    () => [
      getSelectionColumn<SiteStockTableItemData>(),
      {
        accessorKey: 'name',
        header: 'Item',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span>{row.original.name}</span>
            <StringCell value={row.original.sku} mono className="text-xs text-muted-foreground" />
          </div>
        ),
        enableSorting: true,
        size: 260,
      },
      {
        accessorKey: 'categoryName',
        header: 'Category',
        enableSorting: false,
      },
      {
        accessorKey: 'purchasingGroupName',
        header: 'Purchasing Group',
        cell: ({ row }) =>
          row.original.purchasingGroupName === null ? (
            <StringCell value={null} />
          ) : (
            <div className="flex flex-col">
              <span>{row.original.purchasingGroupName}</span>
              <StringCell value={row.original.purchasingGroupCode} mono className="text-xs text-muted-foreground" />
            </div>
          ),
        enableSorting: false,
      },
      {
        id: 'stock',
        header: 'Stock',
        size: 460,
        meta: { grow: true, label: 'Stock' },
        cell: ({ row }) => <SiteStockCell stock={row.original} uomSymbol={row.original.uomSymbol} />,
        enableSorting: false,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'view',
                icon: Eye,
                label: 'View',
                permission: SITE_INVENTORY_ITEMS.view,
                onClick: () => openItem(row.original),
              },
              {
                id: 'add',
                icon: PackagePlus,
                label: 'Add to Site',
                permission: SITE_INVENTORY_ITEMS.setup.add,
                hidden: row.original.atSite,
                dialog: {
                  title: 'Add to Site',
                  className: 'max-w-2xl',
                  description: `${row.original.name} — this site can buy and stock it once it is added.`,
                  content: (close) => <AddToSiteForm item={row.original} onSuccess={close} onCancel={close} />,
                },
              },
              {
                id: 'edit',
                icon: Pencil,
                label: 'Edit Replenishment',
                permission: SITE_INVENTORY_ITEMS.setup.edit,
                hidden: !row.original.atSite,
                dialog: {
                  title: 'Edit Replenishment',
                  className: 'max-w-2xl',
                  description: `How this site restocks ${row.original.name}.`,
                  content: (close) => <EditReplenishmentForm item={row.original} onSuccess={close} onCancel={close} />,
                },
              },
              {
                id: 'remove',
                icon: Trash2,
                label: 'Remove from Site',
                variant: 'destructive',
                permission: SITE_INVENTORY_ITEMS.setup.delete,
                hidden: !row.original.atSite,
                disabled: !row.original.canDelete,
                disabledTip: IN_USE_TIP,
                confirm: {
                  title: `Remove ${row.original.name} from this site?`,
                  description: 'This site can no longer buy, receive or stock it until it is added again.',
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
    [openItem, removeMutation.mutateAsync],
  );

  const inventoryItemsTable = useDataTable({
    columns,
    slug: 'commerce-site-inventory-items',
    label: 'item',
    query: inventoryItemsStockTableQuery,
    enableRowSelection: true,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: INVENTORY_ITEMS_STOCK_TABLE_KEY }),
    defaultClearableContext: [filter('stockStatus').isAnyOf([StockStatusFilterValues.AT_SITE])],
  });
  const { table } = inventoryItemsTable;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Inventory Items" description="The organization's items, and how this site carries them" />
      <DataTable
        table={inventoryItemsTable}
        permission={SITE_INVENTORY_ITEMS.view}
        selectActions={(_pageRows, selection) => {
          // Every ticked item, from whichever page it was ticked on
          const ticked = selection.rows;
          const ids = selection.ids;
          const carried = ticked.some((item) => item.atSite);
          const allCarried = ticked.every((item) => item.atSite);
          const groupIds = new Set(ticked.map((item) => item.purchasingGroupId));
          const allBlocked = ticked.every((item) => item.siteItemStatus === SiteItemStatusValues.BLOCKED);
          const allBuyable = ticked.every((item) => item.siteItemStatus === SiteItemStatusValues.ACTIVE);
          const allRemovable = ticked.every((item) => item.canDelete);
          const resetSelection = { onSuccess: () => table.resetRowSelection() };
          return (
            <>
              <Button
                size="sm"
                variant="outline"
                permission={SITE_INVENTORY_ITEMS.setup.add}
                startAdornment={<PackagePlus className="size-4" />}
                disabled={carried}
                disabledTip="Some selected items are already at this site; select only items it does not carry."
                isLoading={valuationDefault.isLoading}
                onClick={() =>
                  bulkAddDialog.open(
                    ticked.map((item) => ({ inventoryItemId: item.id, name: item.name, uomSymbol: item.uomSymbol })),
                  )
                }
              >
                Add to Site
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={SITE_INVENTORY_ITEMS.setup.purchasingGroup}
                startAdornment={<UsersRound className="size-4" />}
                disabled={!allCarried}
                disabledTip="Some selected items are not at this site; select only items it carries."
                onClick={() => {
                  const [sharedGroupId] = groupIds;
                  groupDialog.open({
                    inventoryItemIds: ids,
                    purchasingGroupId: groupIds.size === 1 ? (sharedGroupId ?? undefined) : undefined,
                  });
                }}
              >
                Change Purchasing Group
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={SITE_INVENTORY_ITEMS.setup.block}
                startAdornment={<Ban className="size-4" />}
                disabled={!allBuyable}
                disabledTip="Some selected items are not at this site or already blocked; select only items it can buy."
                onClick={() => blockDialog.open(ids)}
              >
                Block Purchasing
              </Button>
              <Button
                size="sm"
                variant="outline"
                permission={SITE_INVENTORY_ITEMS.setup.block}
                startAdornment={<CircleCheck className="size-4" />}
                isLoading={bulkUnblockMutation.isPending}
                disabled={!allBlocked}
                disabledTip="Some selected items are not blocked; select only items whose purchasing is blocked."
                onClick={() => bulkUnblockMutation.mutate(ids, resetSelection)}
              >
                Allow Purchasing
              </Button>
              <Button
                size="sm"
                variant="destructive"
                permission={SITE_INVENTORY_ITEMS.setup.delete}
                startAdornment={<Trash2 className="size-4" />}
                isLoading={bulkRemoveMutation.isPending}
                disabled={!allRemovable}
                disabledTip="Some selected items are not at this site or still in use here; select only items it can remove."
                onClick={() => {
                  void confirm({
                    title: `Remove ${pluralize('item', ids.length, true)} from this site?`,
                    description: 'This site can no longer buy, receive or stock them until they are added again.',
                    confirmLabel: 'Remove',
                    variant: 'destructive',
                    onConfirm: () => bulkRemoveMutation.mutateAsync(ids, resetSelection),
                  });
                }}
              >
                Remove from Site
              </Button>
            </>
          );
        }}
        contextBar={
          <>
            <SelectFilter
              key="stockStatus"
              name="stockStatus"
              label="Status"
              placeholder="All"
              multiple
              options={stockStatusFilterOptions}
              mode="context"
            />
            <SelectFilter
              key="type"
              name="type"
              label="Type"
              placeholder="All"
              multiple
              options={inventoryItemTypeOptions}
              mode="context"
            />
            <LocationFilter key="locationId" placeholder="All" multiple mode="context" />
            <UomFilter key="uomId" placeholder="All" multiple mode="context" />
          </>
        }
        filters={[
          <ValueFilter key="name" name="name" label="Name" fieldType="string" />,
          <CategoryFilter key="categoryId" multiple />,
          <PurchasingGroupFilter key="purchasingGroupId" multiple />,
          <CurrencyFieldFilter
            key="stockValue"
            name="stockValue"
            label="Stock Value"
            currencyCode={workspaceCurrency}
            withOperators
            allowZero
          />,
        ]}
        searchConfig={{
          columns: [
            { id: 'name', label: 'Name' },
            { id: 'sku', label: 'SKU' },
          ],
          searchAll: true,
        }}
        toolbarActions={{
          actions: (
            <div className="flex items-center gap-2">
              {addItemsPath && (
                <Button
                  size="sm"
                  variant="outline"
                  startAdornment={<ListPlus className="size-4" />}
                  onClick={() => navigate(addItemsPath)}
                  permission={SITE_INVENTORY_ITEMS.setup.add}
                >
                  Add Items
                </Button>
              )}
              <Button
                shortcut="n"
                size="sm"
                startAdornment={<PackagePlus className="size-4" />}
                onClick={addDialog.open}
                permission={SITE_INVENTORY_ITEMS.setup.add}
              >
                Add to Site
              </Button>
            </div>
          ),
        }}
        emptyStateConfig={{
          icon: Package,
          title: 'No inventory items',
          description: 'Items added to the organization appear here, ready to be added to this site.',
        }}
      />

      <Dialog
        handle={addDialog}
        icon={PackagePlus}
        title="Add to Site"
        className="max-w-2xl"
        description="Pick an item this site does not carry yet. The site can buy and stock it once it is added; levels are in the item's primary unit."
        content={(close) => <AddToSiteForm onSuccess={close} onCancel={close} />}
      />

      <Dialog
        handle={bulkAddDialog}
        icon={PackagePlus}
        title="Add to Site"
        description={(picked) =>
          `Add ${pluralize('selected item', picked.length, true)} to this site. Each is restocked manually until you set its stock levels.`
        }
        render={(close, picked) => (
          <BulkAddToSiteForm
            items={picked.map(({ inventoryItemId }) => ({
              inventoryItemId,
              replenishment: ReplenishmentMethodValues.MANUAL,
            }))}
            pricedItems={standardPrices ? picked : NO_PRICED_ITEMS}
            onSuccess={() => {
              close();
              table.resetRowSelection();
            }}
            onCancel={close}
          />
        )}
      />

      <Dialog
        handle={groupDialog}
        icon={UsersRound}
        title="Change Purchasing Group"
        description={(selection) =>
          `The buying desk responsible for ${pluralize('selected item', selection.inventoryItemIds.length, true)} at this site.`
        }
        render={(close, selection) => (
          <BulkSetPurchasingGroupForm
            inventoryItemIds={selection.inventoryItemIds}
            purchasingGroupId={selection.purchasingGroupId}
            onSuccess={() => {
              close();
              table.resetRowSelection();
            }}
            onCancel={close}
          />
        )}
      />

      <Dialog
        handle={blockDialog}
        icon={Ban}
        iconVariant="destructive"
        title="Block Purchasing"
        description={(ids) =>
          `Stop this site buying ${pluralize('selected item', ids.length, true)}. Stock on hand and goods already ordered still move.`
        }
        render={(close, ids) => (
          <BulkBlockSiteItemsForm
            inventoryItemIds={ids}
            onSuccess={() => {
              close();
              table.resetRowSelection();
            }}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
