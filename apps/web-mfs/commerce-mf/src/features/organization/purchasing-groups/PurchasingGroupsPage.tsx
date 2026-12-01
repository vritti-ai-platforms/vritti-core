import { useQueryClient } from '@tanstack/react-query';
import { ORG_PURCHASING_GROUPS } from '@vritti/commerce-permissions/purchasing-groups';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  type RowAction,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { ValueFilter } from '@vritti/quantum-ui/ValueFilter';
import { CheckCircle2, Pencil, Plus, PowerOff, Trash2, UsersRound } from 'lucide-react';
import { useMemo } from 'react';
import {
  PURCHASING_GROUPS_TABLE_KEY,
  useDeletePurchasingGroup,
  usePurchasingGroupsTable,
  useSetPurchasingGroupActive,
} from '@/hooks/organization/purchasing-groups';
import type { PurchasingGroupData } from '@/schemas/purchasing-groups';
import { AddPurchasingGroupDialog } from './forms/AddPurchasingGroupDialog';
import { EditPurchasingGroupDialog } from './forms/EditPurchasingGroupDialog';

const STATUS_OPTIONS = [
  { value: 'true', label: 'Active' },
  { value: 'false', label: 'Inactive' },
];

// Names what still uses a purchasing group, for the delete action's disabled tip
function usageText(group: PurchasingGroupData): string {
  const parts = [
    group.siteItemCount > 0 ? pluralize('site item', group.siteItemCount, true) : null,
    group.purchaseCount > 0 ? pluralize('purchase', group.purchaseCount, true) : null,
    group.purchaseItemCount > 0 ? pluralize('purchase item', group.purchaseItemCount, true) : null,
    group.purchaseOrderCount > 0 ? pluralize('purchase order', group.purchaseOrderCount, true) : null,
  ].filter(Boolean);
  return `Used by ${parts.join(', ')}. Deactivate it instead.`;
}

// The organization's purchasing groups: the buying desks that own items at sites, purchases and purchase orders
export const PurchasingGroupsPage = () => {
  const queryClient = useQueryClient();
  const purchasingGroupsTableQuery = usePurchasingGroupsTable();
  const addDialog = useDialog();
  const setActiveMutation = useSetPurchasingGroupActive();
  const deleteMutation = useDeletePurchasingGroup();

  const columns = useMemo<ColumnDef<PurchasingGroupData>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => <StringCell value={row.original.code} mono />,
        enableSorting: true,
      },
      { accessorKey: 'name', header: 'Name', enableSorting: true },
      {
        accessorKey: 'email',
        header: 'Email',
        cell: ({ row }) => <StringCell value={row.original.email} />,
        enableSorting: true,
      },
      {
        accessorKey: 'phone',
        header: 'Phone',
        cell: ({ row }) => <StringCell value={row.original.phone} mono />,
        enableSorting: true,
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) =>
          row.original.isActive ? <Badge variant="success">Active</Badge> : <Badge variant="outline">Inactive</Badge>,
        enableSorting: true,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const group = row.original;
          const actions: RowAction[] = [
            {
              id: 'edit',
              icon: Pencil,
              label: 'Edit',
              permission: ORG_PURCHASING_GROUPS.edit,
              dialog: {
                title: 'Edit Purchasing Group',
                description: 'Update the code, name and buyer contact.',
                className: 'max-w-2xl',
                content: (close) => (
                  <EditPurchasingGroupDialog purchasingGroup={group} onSuccess={close} onCancel={close} />
                ),
              },
            },
            group.isActive
              ? {
                  id: 'deactivate',
                  icon: PowerOff,
                  label: 'Deactivate',
                  permission: ORG_PURCHASING_GROUPS.toggle,
                  confirm: {
                    title: `Deactivate "${group.name}"?`,
                    description: `Items, purchases and purchase orders keep ${group.name}, but it can no longer be given to anything new.`,
                    confirmLabel: 'Deactivate',
                  },
                  onClick: () => setActiveMutation.mutate({ id: group.id, isActive: false }),
                }
              : {
                  id: 'activate',
                  icon: CheckCircle2,
                  label: 'Activate',
                  permission: ORG_PURCHASING_GROUPS.toggle,
                  onClick: () => setActiveMutation.mutate({ id: group.id, isActive: true }),
                },
            {
              id: 'delete',
              icon: Trash2,
              label: 'Delete',
              variant: 'destructive',
              permission: ORG_PURCHASING_GROUPS.delete,
              disabled: !group.canDelete,
              disabledTip: usageText(group),
              confirm: {
                title: `Delete "${group.name}"?`,
                description: `The purchasing group ${group.name} will be permanently removed. This action cannot be undone.`,
                confirmLabel: 'Delete',
                variant: 'destructive',
              },
              onClick: () => deleteMutation.mutate(group.id),
            },
          ];
          return <RowActions actions={actions} />;
        },
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [setActiveMutation.mutate, deleteMutation.mutate],
  );

  const purchasingGroupsTable = useDataTable({
    columns,
    slug: 'commerce-org-purchasing-groups',
    label: 'purchasing group',
    query: purchasingGroupsTableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PURCHASING_GROUPS_TABLE_KEY }),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Purchasing Groups"
        description="The buying desks responsible for items at each site, and the buyer contact their purchase orders carry."
      />

      <DataTable
        table={purchasingGroupsTable}
        permission={ORG_PURCHASING_GROUPS.view}
        filters={[
          <ValueFilter key="code" name="code" label="Code" fieldType="string" />,
          <ValueFilter key="name" name="name" label="Name" fieldType="string" />,
          <ValueFilter key="email" name="email" label="Email" fieldType="string" />,
          <ValueFilter key="phone" name="phone" label="Phone" fieldType="string" />,
          <SelectFilter key="isActive" name="isActive" label="Status" options={STATUS_OPTIONS} />,
        ]}
        searchConfig={{
          columns: [
            { id: 'name', label: 'Name' },
            { id: 'code', label: 'Code' },
            { id: 'email', label: 'Email' },
          ],
          searchAll: true,
        }}
        toolbarActions={{
          actions: (
            <Button
              size="sm"
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={ORG_PURCHASING_GROUPS.add}
            >
              Add Purchasing Group
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: UsersRound,
          title: 'No purchasing groups',
          description:
            'Add a purchasing group for each buying desk, such as pharma or FMCG, then give items its group at each site.',
          action: (
            <Button
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
              permission={ORG_PURCHASING_GROUPS.add}
            >
              Add Purchasing Group
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={UsersRound}
        title="Add Purchasing Group"
        description="A buying desk, or a buyer, responsible for buying certain items at the sites that carry them."
        className="max-w-2xl"
        content={(close) => <AddPurchasingGroupDialog onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
