import { useQueryClient } from '@tanstack/react-query';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, DataTable, RowActions, StringCell, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { Fingerprint, Plus, Trash2 } from 'lucide-react';
import type React from 'react';
import { useMemo } from 'react';
import { IDENTIFIER_TYPE_LABELS, type PartyIdentifierRow } from '@/schemas/party-identifiers';
import type { IdentifiersBinding } from '../../bindings';
import { AddIdentifierDialog } from './forms/AddIdentifierDialog';

interface IdentifiersTabProps {
  partyId: string;
  binding: IdentifiersBinding;
}

export const IdentifiersTab: React.FC<IdentifiersTabProps> = ({ partyId, binding }) => {
  const queryClient = useQueryClient();
  const addDialog = useDialog();
  const identifiersTableQuery = binding.useList(partyId);
  const deleteMutation = binding.useRemove(partyId);

  const columns = useMemo<ColumnDef<PartyIdentifierRow>[]>(
    () => [
      {
        accessorKey: 'idType',
        header: 'Type',
        cell: ({ row }) => <Badge variant="outline">{IDENTIFIER_TYPE_LABELS[row.original.idType]}</Badge>,
      },
      {
        accessorKey: 'idValue',
        header: 'Number',
        cell: ({ row }) => <StringCell value={row.original.idValue} mono />,
      },
      {
        accessorKey: 'isPrimary',
        header: 'Primary',
        cell: ({ row }) =>
          row.original.isPrimary ? (
            <Badge variant="secondary" className="bg-success/15 text-success-ink">
              Primary
            </Badge>
          ) : (
            '—'
          ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'delete',
                icon: Trash2,
                label: 'Remove',
                variant: 'destructive',
                permission: binding.permissions.delete,
                confirm: {
                  title: 'Remove identifier?',
                  description: `Remove the "${IDENTIFIER_TYPE_LABELS[row.original.idType]}" identifier ${row.original.idValue}?`,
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
    [binding.permissions.delete, deleteMutation.mutateAsync],
  );

  const identifiersTable = useDataTable({
    columns,
    query: identifiersTableQuery,
    slug: binding.slug(partyId),
    label: 'identifier',
    enableRowSelection: false,
    enableSorting: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: binding.queryKey(partyId) }),
  });

  return (
    <>
      <DataTable
        table={identifiersTable}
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
              Add Identifier
            </Button>
          ),
        }}
        emptyStateConfig={{
          icon: Fingerprint,
          title: 'No identifiers',
          description: binding.emptyDescription,
          action: (
            <Button
              permission={binding.permissions.add}
              startAdornment={<Plus className="size-4" />}
              onClick={addDialog.open}
            >
              Add Identifier
            </Button>
          ),
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Fingerprint}
        title="Add Identifier"
        description="Record an identity document number for this party."
        content={(close) => (
          <AddIdentifierDialog partyId={partyId} binding={binding} onSuccess={close} onCancel={close} />
        )}
      />
    </>
  );
};
