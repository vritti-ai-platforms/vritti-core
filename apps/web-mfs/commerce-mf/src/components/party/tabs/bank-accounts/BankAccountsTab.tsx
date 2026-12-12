import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { StatusSwitch } from '@vritti/quantum-ui/StatusSwitch';
import { Landmark, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import type { PartyBankAccountRow } from '@/schemas/party-bank-accounts';
import type { BankAccountsBinding } from '../../bindings';
import { BankAccountDetailsCard } from './BankAccountDetailsCard';
import { AddBankAccountDialog } from './forms/AddBankAccountDialog';
import { EditBankAccountDialog } from './forms/EditBankAccountDialog';

interface BankAccountsTabProps {
  partyId: string;
  binding: BankAccountsBinding;
}

export const BankAccountsTab: React.FC<BankAccountsTabProps> = ({ partyId, binding }) => {
  const queryClient = useQueryClient();
  const addDialog = useDialog();
  const bankAccountsTableQuery = binding.useList(partyId);
  const setActiveMutation = binding.useSetActive(partyId);
  const deleteMutation = binding.useRemove(partyId);

  const columns = useMemo<ColumnDef<PartyBankAccountRow>[]>(
    () => [
      {
        accessorKey: 'accountName',
        header: 'Account',
        size: 240,
        meta: { grow: true },
        cell: ({ row }) => (
          <div className="flex items-center justify-center gap-2">
            <StringCell value={row.original.accountName} />
            {row.original.isPrimary && <Badge variant="success">Primary</Badge>}
          </div>
        ),
      },
      {
        accessorKey: 'accountNumber',
        header: 'Account Number',
        size: 180,
        cell: ({ row }) => <StringCell value={row.original.accountNumber} mono />,
      },
      {
        accessorKey: 'bankName',
        header: 'Bank',
        size: 200,
        cell: ({ row }) => (
          <div className="flex flex-col items-center gap-0.5">
            <StringCell value={row.original.bankName} />
            <StringCell value={row.original.branchName} className="text-xs text-muted-foreground" />
          </div>
        ),
      },
      {
        id: 'details',
        header: 'Details',
        size: 340,
        enableSorting: false,
        cell: ({ row }) => <BankAccountDetailsCard account={row.original} />,
      },
      {
        accessorKey: 'isActive',
        size: 150,
        header: 'Status',
        cell: ({ row }) => (
          <StatusSwitch
            checked={row.original.isActive}
            permission={binding.permissions.toggle}
            disabled={row.original.isPrimary && row.original.isActive}
            disabledTip="The primary account must stay active. Set another account as primary first."
            isLoading={setActiveMutation.isPending && setActiveMutation.variables?.bankAccountId === row.original.id}
            onCheckedChange={(isActive) => setActiveMutation.mutate({ bankAccountId: row.original.id, isActive })}
            ariaLabel={`Mark ${row.original.accountName} account active`}
          />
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
                id: 'edit',
                icon: Pencil,
                label: 'Edit',
                permission: binding.permissions.edit,
                dialog: {
                  title: 'Edit Bank Account',
                  description: 'Update the details for this bank account.',
                  className: 'max-w-3xl',
                  content: (close) => (
                    <EditBankAccountDialog
                      partyId={partyId}
                      binding={binding}
                      account={row.original}
                      onSuccess={close}
                      onCancel={close}
                    />
                  ),
                },
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive',
                permission: binding.permissions.delete,
                confirm: {
                  title: 'Delete bank account?',
                  description: `Delete the account "${row.original.accountName}" (${row.original.accountNumber})?`,
                  confirmLabel: 'Delete',
                  variant: 'destructive',
                },
                onClick: () => deleteMutation.mutateAsync(row.original.id),
              },
            ]}
          />
        ),
      },
    ],
    [setActiveMutation, partyId, binding, deleteMutation.mutateAsync],
  );

  const bankAccountsTable = useDataTable({
    columns,
    query: bankAccountsTableQuery,
    slug: binding.slug(partyId),
    label: 'bank account',
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.queryKey(partyId) }),
  });

  return (
    <>
      <DataTable
        table={bankAccountsTable}
        mode="tab"
        permission={binding.permissions.view}
        toolbarActions={{
          actions: (
            <Button
              shortcut="n"
              size="sm"
              permission={binding.permissions.add}
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
            >
              Add Account
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Landmark,
          title: 'No bank accounts',
          description: binding.emptyDescription,
          action: (
            <Button
              permission={binding.permissions.add}
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
            >
              Add Account
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Landmark}
        title="Add Bank Account"
        description="Record a bank account for this party."
        className="max-w-3xl"
        content={(close) => (
          <AddBankAccountDialog partyId={partyId} binding={binding} onSuccess={close} onCancel={close} />
        )}
      />
    </>
  );
};
