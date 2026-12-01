import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { countryFlag } from '@vritti/quantum-ui/selects/iso-country';
import { Landmark, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import type { PartyBankAccountRow } from '@/schemas/party-bank-accounts';
import type { BankAccountsBinding } from '../../bindings';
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
  const deleteMutation = binding.useRemove(partyId);

  const columns = useMemo<ColumnDef<PartyBankAccountRow>[]>(
    () => [
      {
        accessorKey: 'accountName',
        header: 'Account Holder',
        cell: ({ row }) => <StringCell value={row.original.accountName} />,
      },
      {
        accessorKey: 'countryCode',
        header: 'Country',
        cell: ({ row }) => `${countryFlag(row.original.countryCode)} ${row.original.countryCode}`,
      },
      {
        accessorKey: 'accountNumber',
        header: 'Account Number',
        cell: ({ row }) => <StringCell value={row.original.accountNumber} mono />,
      },
      {
        accessorKey: 'iban',
        header: 'IBAN',
        cell: ({ row }) => <StringCell value={row.original.iban} mono />,
      },
      {
        accessorKey: 'bankName',
        header: 'Bank',
        cell: ({ row }) => <StringCell value={row.original.bankName} />,
      },
      {
        accessorKey: 'bankCode',
        header: 'Bank Code',
        cell: ({ row }) => <StringCell value={row.original.bankCode} mono />,
      },
      {
        accessorKey: 'swiftCode',
        header: 'SWIFT / BIC',
        cell: ({ row }) => <StringCell value={row.original.swiftCode} mono />,
      },
      {
        accessorKey: 'isPrimary',
        header: 'Primary',
        cell: ({ row }) => (row.original.isPrimary ? <Badge variant="success">Primary</Badge> : '—'),
      },
      {
        accessorKey: 'isActive',
        header: 'Status',
        cell: ({ row }) => (
          <Badge variant={row.original.isActive ? 'success' : 'outline'}>
            {row.original.isActive ? 'Active' : 'Inactive'}
          </Badge>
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
                  description: `Delete the account "${row.original.accountName}" (${row.original.accountNumber ?? row.original.iban})?`,
                  confirmLabel: 'Delete',
                  variant: 'destructive',
                },
                onClick: () => deleteMutation.mutate(row.original.id),
              },
            ]}
          />
        ),
      },
    ],
    [partyId, binding, deleteMutation.mutate],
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
