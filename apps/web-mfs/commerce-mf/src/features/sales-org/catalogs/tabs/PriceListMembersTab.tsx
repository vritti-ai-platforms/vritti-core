import { useQueryClient } from '@tanstack/react-query';
import { SO_CATALOGS } from '@vritti/commerce-permissions/catalogs';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, type RowAction, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { ListChecks, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import {
  SO_CATALOG_PRICE_LIST_MEMBERS_TABLE_KEY,
  usePriceListMembersTable,
  useRemovePriceListMember,
} from '@/hooks/sales-org/catalogs';
import type { CatalogData, PriceListMemberData } from '@/schemas/catalogs';
import { AddPriceListMemberDialog } from '../forms/AddPriceListMemberDialog';

// The member a row names: a customer or a delivering site
function memberOf(row: PriceListMemberData): { name: string; kind: string } {
  if (row.partyName) return { name: row.partyName, kind: 'Customer' };
  if (row.siteName) return { name: row.siteName, kind: 'Site' };
  return { name: '', kind: '' };
}

// Which customers and delivering sites are in which price list for this catalog
export const PriceListMembersTab: React.FC<{ catalog: CatalogData }> = ({ catalog }) => {
  const queryClient = useQueryClient();
  const tableQuery = usePriceListMembersTable(catalog.id);
  const addDialog = useDialog();
  const removeMutation = useRemovePriceListMember();

  const columns = useMemo<ColumnDef<PriceListMemberData>[]>(
    () => [
      { accessorKey: 'priceListName', header: 'Price List', enableSorting: true },
      { id: 'member', header: 'Member', cell: ({ row }) => memberOf(row.original).name, enableSorting: false },
      {
        id: 'kind',
        header: 'Kind',
        cell: ({ row }) => <Badge variant="outline">{memberOf(row.original).kind}</Badge>,
        enableSorting: false,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const r = row.original;
          const member = memberOf(r);
          const actions: RowAction[] = [
            {
              id: 'remove',
              icon: Trash2,
              label: 'Remove',
              variant: 'destructive',
              permission: SO_CATALOGS.priceListMembers.delete,
              confirm: {
                title: `Remove ${member.name}?`,
                description: `${member.name} will no longer get the prices of ${r.priceListName} in ${catalog.name}.`,
                confirmLabel: 'Remove',
                variant: 'destructive',
              },
              onClick: () => removeMutation.mutateAsync(r.id),
            },
          ];
          return <RowActions actions={actions} />;
        },
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [catalog.name, removeMutation],
  );

  const table = useDataTable({
    columns,
    slug: 'commerce-so-catalog-price-list-members',
    label: 'member',
    query: tableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: SO_CATALOG_PRICE_LIST_MEMBERS_TABLE_KEY(catalog.id) }),
  });

  return (
    <>
      <DataTable
        table={table}
        mode="tab"
        permission={SO_CATALOGS.priceListMembers.view}
        searchConfig={{
          columns: [
            { id: 'priceListName', label: 'Price List' },
            { id: 'partyName', label: 'Customer' },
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
              permission={SO_CATALOGS.priceListMembers.add}
            >
              Add Member
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: ListChecks,
          title: 'No price list members',
          description: 'Put customers or delivering sites in a price list to give them its prices.',
        }}
      />

      <Dialog
        handle={addDialog}
        icon={ListChecks}
        title="Add Member"
        description={`Give a customer or a site the prices of a price list in ${catalog.name}.`}
        content={(close) => <AddPriceListMemberDialog catalogId={catalog.id} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
