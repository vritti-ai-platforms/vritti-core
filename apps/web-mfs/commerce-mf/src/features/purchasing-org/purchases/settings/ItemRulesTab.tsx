import { useQueryClient } from '@tanstack/react-query';
import { PO_PURCHASES } from '@vritti/commerce-permissions/purchases';
import { Badge } from '@vritti/quantum-ui/Badge';
import {
  type ColumnDef,
  DataTable,
  NumberCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { useConfirm } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { ListChecks, UsersRound } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { SetItemSitePurchasingGroupForm } from '@/components/purchases/item-list/SetItemSitePurchasingGroupForm';
import {
  PURCHASE_ITEM_SOURCING_TABLE_KEY,
  useItemSourcingTable,
  useSetItemSitePurchasingGroup,
  useSetItemSiteSupplierItemsRequired,
} from '@/hooks/purchasing-org/purchases';
import type { ItemSiteSourcingRow } from '@/schemas/purchases';
import { PurchasingGroupFilter } from '@/selectors/purchasing-group';
import { SiteFilter } from '@/selectors/site';

const ITEM_RULE_OPTIONS = [
  { value: 'true', label: 'Source list only' },
  { value: 'false', label: "Follows the site's rule" },
];

// The items the purchasing organization's sites carry, one row per item and site: whether the site buys the item only
// from its source list, how many suppliers there it can buy it from, and the purchasing group buying it
export const ItemRulesTab = () => {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const sourcingQuery = useItemSourcingTable();
  const requiredMutation = useSetItemSiteSupplierItemsRequired();

  // Asks before tying an item to a source list that holds no usable supplier, since the site could no longer order it
  const handleRequiredChange = useCallback(
    async (row: ItemSiteSourcingRow, required: boolean) => {
      if (required && row.sourceCount === 0) {
        const confirmed = await confirm({
          title: `Buy ${row.inventoryItemName} only from the source list?`,
          description: `${row.siteName}'s source list has no supplier for ${row.inventoryItemName} that is in force and not blocked, so the site can't order it until one is added.`,
          confirmLabel: 'Source List Only',
        });
        if (!confirmed) return;
      }
      requiredMutation.mutate({ inventoryItemId: row.inventoryItemId, siteId: row.siteId, required });
    },
    [confirm, requiredMutation],
  );

  const columns = useMemo<ColumnDef<ItemSiteSourcingRow>[]>(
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
            <StringCell value={row.original.siteCode} mono className="text-xs text-muted-foreground" />
          </div>
        ),
      },
      {
        accessorKey: 'supplierItemsRequired',
        header: 'Source List Only',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.supplierItemsRequired || row.original.siteSupplierItemsRequired}
            permission={PO_PURCHASES.settings.edit}
            disabled={row.original.siteSupplierItemsRequired}
            disabledTip={`${row.original.siteName} buys every item only from its source list.`}
            isLoading={
              requiredMutation.isPending &&
              requiredMutation.variables?.inventoryItemId === row.original.inventoryItemId &&
              requiredMutation.variables?.siteId === row.original.siteId
            }
            onCheckedChange={(required) => handleRequiredChange(row.original, required)}
            ariaLabel={`${row.original.siteName} buys ${row.original.inventoryItemName} only from its source list`}
          />
        ),
      },
      {
        accessorKey: 'sourceCount',
        header: 'Suppliers',
        enableSorting: false,
        cell: ({ row }) =>
          row.original.sourceCount === 0 &&
          (row.original.supplierItemsRequired || row.original.siteSupplierItemsRequired) ? (
            <Badge variant="warning">None — can't order</Badge>
          ) : (
            <NumberCell value={row.original.sourceCount} />
          ),
      },
      {
        accessorKey: 'purchasingGroupName',
        header: 'Purchasing Group',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex flex-col">
            <StringCell value={row.original.purchasingGroupName} />
            <StringCell value={row.original.purchasingGroupCode} mono className="text-xs text-muted-foreground" />
          </div>
        ),
      },
      {
        id: 'actions',
        header: '',
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'purchasing-group',
                icon: UsersRound,
                label: 'Change Purchasing Group',
                permission: PO_PURCHASES.settings.edit,
                dialog: {
                  title: 'Change Purchasing Group',
                  description: `The buying desk responsible for ${row.original.inventoryItemName} at ${row.original.siteName}.`,
                  content: (close) => (
                    <SetItemSitePurchasingGroupForm
                      useSet={useSetItemSitePurchasingGroup}
                      inventoryItemId={row.original.inventoryItemId}
                      siteId={row.original.siteId}
                      onSuccess={close}
                      onCancel={close}
                    />
                  ),
                },
              },
            ]}
          />
        ),
      },
    ],
    [handleRequiredChange, requiredMutation.isPending, requiredMutation.variables],
  );

  const sourcingTable = useDataTable({
    columns,
    query: sourcingQuery,
    slug: 'commerce-po-item-sourcing',
    label: 'item',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PURCHASE_ITEM_SOURCING_TABLE_KEY }),
  });

  return (
    <DataTable
      table={sourcingTable}
      mode="tab"
      permission={PO_PURCHASES.settings.view}
      contextBar={<SiteFilter key="siteId" name="siteId" label="Site" placeholder="All sites" mode="context" />}
      filters={[
        <SelectFilter
          key="supplierItemsRequired"
          name="supplierItemsRequired"
          label="Item Rule"
          options={ITEM_RULE_OPTIONS}
        />,
        <PurchasingGroupFilter key="purchasingGroupId" label="Group" placeholder="All" multiple />,
      ]}
      searchConfig={{ columns: [{ id: 'inventoryItemName', label: 'Item' }], searchAll: true }}
      emptyStateConfig={{
        icon: ListChecks,
        title: 'No items',
        description: "The purchasing organization's sites carry no items yet.",
      }}
    />
  );
};
