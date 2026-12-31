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
  useSetItemSiteSourcingRulesRequired,
} from '@/hooks/purchasing-org/purchases';
import type { ItemSiteSourcingRow } from '@/schemas/purchases';
import { PurchasingGroupFilter } from '@/selectors/purchasing-group';
import { SiteFilter } from '@/selectors/site';

const ITEM_RULE_OPTIONS = [
  { value: 'true', label: 'Sourcing rules required' },
  { value: 'false', label: "Follows the site's rule" },
];

// Lists the items the purchasing organization's sites carry with whether each needs sourcing rules
export const ItemRulesTab = () => {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const sourcingQuery = useItemSourcingTable();
  const requiredMutation = useSetItemSiteSourcingRulesRequired();

  // Asks before tying an item to sourcing rules that holds no usable supplier, since the site could no longer order it
  const handleRequiredChange = useCallback(
    (row: ItemSiteSourcingRow, required: boolean) => {
      const change = { inventoryItemId: row.inventoryItemId, siteId: row.siteId, required };
      if (!required || row.sourceCount > 0) {
        requiredMutation.mutate(change);
        return;
      }
      void confirm({
        title: `Require sourcing rules for ${row.inventoryItemName}?`,
        description: `${row.siteName} has no sourcing rule for ${row.inventoryItemName} that is in force and not blocked, so the site can't order it until one is added.`,
        confirmLabel: 'Require Sourcing Rules',
        onConfirm: () => requiredMutation.mutateAsync(change),
      });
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
        accessorKey: 'sourcingRulesRequired',
        header: 'Sourcing Rules Required',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.sourcingRulesRequired || row.original.siteSourcingRulesRequired}
            permission={PO_PURCHASES.siteRules.edit}
            disabled={row.original.siteSourcingRulesRequired}
            disabledTip={`${row.original.siteName} requires sourcing rules for every item.`}
            isLoading={
              requiredMutation.isPending &&
              requiredMutation.variables?.inventoryItemId === row.original.inventoryItemId &&
              requiredMutation.variables?.siteId === row.original.siteId
            }
            onCheckedChange={(required) => handleRequiredChange(row.original, required)}
            ariaLabel={`${row.original.siteName} requires sourcing rules for ${row.original.inventoryItemName}`}
          />
        ),
      },
      {
        accessorKey: 'sourceCount',
        header: 'Suppliers',
        enableSorting: false,
        cell: ({ row }) =>
          row.original.sourceCount === 0 &&
          (row.original.sourcingRulesRequired || row.original.siteSourcingRulesRequired) ? (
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
                permission: PO_PURCHASES.siteRules.edit,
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
      permission={PO_PURCHASES.siteRules.view}
      contextBar={<SiteFilter key="siteId" name="siteId" label="Site" placeholder="All sites" mode="context" />}
      filters={[
        <SelectFilter
          key="sourcingRulesRequired"
          name="sourcingRulesRequired"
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
