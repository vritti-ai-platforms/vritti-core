import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@vritti/quantum-ui/Button';
import { AddressCell, type ColumnDef, DataTable, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { ADDRESS_FUNCTION_LABELS, type PartyAddressRow } from '@/schemas/party-addresses';
import type { AddressesBinding } from '../../bindings';
import { FunctionChips } from '../../FunctionChips';
import { AddAddressDialog } from './forms/AddAddressDialog';
import { EditAddressDialog } from './forms/EditAddressDialog';

interface AddressesTabProps {
  partyId: string;
  binding: AddressesBinding;
}

export const AddressesTab: React.FC<AddressesTabProps> = ({ partyId, binding }) => {
  const queryClient = useQueryClient();
  const addDialog = useDialog();
  const addressesTableQuery = binding.useList(partyId);
  const deleteMutation = binding.useRemove(partyId);

  const columns = useMemo<ColumnDef<PartyAddressRow>[]>(
    () => [
      {
        id: 'address',
        header: 'Address',
        enableSorting: false,
        cell: ({ row }) => <AddressCell value={row.original.address} />,
      },
      {
        accessorKey: 'functions',
        header: 'Handles',
        enableSorting: false,
        cell: ({ row }) => <FunctionChips functions={row.original.functions} labels={ADDRESS_FUNCTION_LABELS} />,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'edit',
                icon: Pencil,
                label: 'Edit',
                permission: binding.permissions.edit,
                dialog: {
                  title: 'Edit Address',
                  description: 'Update the postal address for this party.',
                  className: 'max-w-3xl',
                  content: (close) => (
                    <EditAddressDialog
                      partyId={partyId}
                      binding={binding}
                      address={row.original}
                      onSuccess={close}
                      onCancel={close}
                    />
                  ),
                },
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Remove',
                variant: 'destructive',
                permission: binding.permissions.delete,
                confirm: {
                  title: 'Remove address?',
                  description: [
                    `Remove the address at ${row.original.address.line1}?`,
                    row.original.orderingPurchasingOrgCount > 0
                      ? `It is picked as the order address in the supplier terms of ${pluralize('purchasing org', row.original.orderingPurchasingOrgCount, true)} and will be cleared there.`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' '),
                  confirmLabel: 'Remove',
                  variant: 'destructive',
                },
                onClick: () => deleteMutation.mutateAsync(row.original.id),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [partyId, binding, deleteMutation.mutateAsync],
  );

  const addressesTable = useDataTable({
    columns,
    query: addressesTableQuery,
    slug: binding.slug(partyId),
    label: 'address',
    enableRowSelection: false,
    enableSorting: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.queryKey(partyId) }),
  });

  return (
    <>
      <DataTable
        table={addressesTable}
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
              Add Address
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: MapPin,
          title: 'No addresses',
          description: binding.emptyDescription,
          action: (
            <Button
              permission={binding.permissions.add}
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
            >
              Add Address
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={MapPin}
        title="Add Address"
        description="Record a postal address for this party."
        className="max-w-3xl"
        content={(close) => <AddAddressDialog partyId={partyId} binding={binding} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
