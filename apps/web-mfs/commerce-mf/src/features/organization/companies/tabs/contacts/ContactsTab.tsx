import { useQueryClient } from '@tanstack/react-query';
import { ORG_COMPANIES } from '@vritti/commerce-permissions/companies';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Pencil, Plus, Trash2, Users } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { FunctionChips } from '@/components/party/FunctionChips';
import {
  COMPANY_CONTACTS_TABLE_KEY,
  useCompanyContactsTable,
  useRemoveCompanyContact,
} from '@/hooks/organization/companies';
import { CONTACT_FUNCTION_LABELS, type CompanyContactRow } from '@/schemas/companies';
import { AddCompanyContactDialog } from './forms/AddCompanyContactDialog';
import { EditCompanyContactDialog } from './forms/EditCompanyContactDialog';

interface ContactsTabProps {
  companyId: string;
  onContactsChange?: () => void;
}

export const ContactsTab: React.FC<ContactsTabProps> = ({ companyId, onContactsChange }) => {
  const queryClient = useQueryClient();
  const addDialog = useDialog();
  const companyContactsTableQuery = useCompanyContactsTable(companyId);
  const removeMutation = useRemoveCompanyContact(companyId, { onSuccess: onContactsChange });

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
                permission: ORG_COMPANIES.contacts.edit,
                dialog: {
                  title: 'Edit Contact',
                  description: 'Update the role and contact functions for this contact.',
                  content: (close) => (
                    <EditCompanyContactDialog
                      companyId={companyId}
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
                permission: ORG_COMPANIES.contacts.delete,
                confirm: {
                  title: 'Remove contact?',
                  description: [
                    `Remove "${row.original.childName}" from this company?`,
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
    [companyId, removeMutation.mutateAsync],
  );

  const companyContactsTable = useDataTable({
    columns,
    query: companyContactsTableQuery,
    slug: `commerce-org-company-${companyId}-contacts`,
    label: 'contact',
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: COMPANY_CONTACTS_TABLE_KEY(companyId) }),
  });

  return (
    <>
      <DataTable
        table={companyContactsTable}
        mode="tab"
        permission={ORG_COMPANIES.contacts.view}
        toolbarActions={{
          actions: (
            <Button
              shortcut="n"
              size="sm"
              permission={ORG_COMPANIES.contacts.add}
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
          description: 'Link a person to this company as a contact to record who to reach and how.',
          action: (
            <Button
              permission={ORG_COMPANIES.contacts.add}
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
        description="Link a person to this company as a contact, with their role and contact functions."
        content={(close) => (
          <AddCompanyContactDialog
            companyId={companyId}
            onSuccess={() => {
              onContactsChange?.();
              close();
            }}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
