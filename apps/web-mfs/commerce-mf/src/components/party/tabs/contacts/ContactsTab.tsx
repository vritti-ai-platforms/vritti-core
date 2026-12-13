import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { CONTACT_FUNCTION_LABELS, type CompanyContactRow } from '@/schemas/companies';
import type { ContactsBinding } from '../../bindings';
import { FunctionChips } from '../../FunctionChips';
import { AddContactDialog } from './forms/AddContactDialog';
import { EditContactDialog } from './forms/EditContactDialog';

interface ContactsTabProps {
  partyId: string;
  binding: ContactsBinding;
}

export const ContactsTab: React.FC<ContactsTabProps> = ({ partyId, binding }) => {
  const queryClient = useQueryClient();
  const addDialog = useDialog();
  const contactsTableQuery = binding.useList(partyId);
  const removeMutation = binding.useRemove(partyId);

  const columns = useMemo<ColumnDef<CompanyContactRow>[]>(
    () => [
      {
        accessorKey: 'childName',
        header: 'Name',
        enableSorting: true,
      },
      {
        accessorKey: 'jobTitle',
        header: 'Job Title',
        cell: ({ row }) => <StringCell value={row.original.jobTitle} />,
      },
      {
        accessorKey: 'childEmail',
        header: 'Email',
        cell: ({ row }) => <StringCell value={row.original.childEmail} />,
      },
      {
        accessorKey: 'childPhone',
        header: 'Phone',
        cell: ({ row }) => <StringCell value={row.original.childPhone} mono />,
      },
      {
        accessorKey: 'functions',
        header: 'Handles',
        enableSorting: false,
        cell: ({ row }) => <FunctionChips functions={row.original.functions} labels={CONTACT_FUNCTION_LABELS} />,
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
                  title: 'Edit Contact',
                  description: 'Update the role and contact functions for this contact.',
                  content: (close) => (
                    <EditContactDialog
                      partyId={partyId}
                      binding={binding}
                      contact={row.original}
                      onSuccess={close}
                      onCancel={close}
                    />
                  ),
                },
              },
              {
                id: 'remove',
                icon: Trash2,
                label: 'Remove',
                variant: 'destructive',
                permission: binding.permissions.delete,
                confirm: {
                  title: 'Remove contact?',
                  description: [
                    `Remove "${row.original.childName}" as a contact?`,
                    row.original.orderingPurchasingOrgCount > 0
                      ? `They, and any of their emails or phones, are picked for ordering in the supplier terms of ${pluralize('purchasing org', row.original.orderingPurchasingOrgCount, true)} and will be cleared there.`
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' '),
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
    [partyId, binding, removeMutation.mutateAsync],
  );

  const contactsTable = useDataTable({
    columns,
    query: contactsTableQuery,
    slug: binding.slug(partyId),
    label: 'contact',
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.queryKey(partyId) }),
  });

  return (
    <>
      <DataTable
        table={contactsTable}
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
              Add Contact
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Users,
          title: 'No contacts',
          description: binding.emptyDescription,
          action: (
            <Button
              permission={binding.permissions.add}
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
            >
              Add Contact
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Users}
        title="Add Contact"
        description="Link a person as a contact, with their role and contact functions."
        content={(close) => <AddContactDialog partyId={partyId} binding={binding} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
