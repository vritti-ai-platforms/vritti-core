import { useQueryClient } from '@tanstack/react-query';
import { ORG_TRANSPORT_DOCUMENTS } from '@vritti/commerce-permissions/transport-documents';
import { Button } from '@vritti/quantum-ui/Button';
import { type ColumnDef, CurrencyCell, DataTable, RowActions, useDataTable } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { countryFlag } from '@vritti/quantum-ui/selects/iso-country';
import { Pencil, Plus, Trash2, Truck } from 'lucide-react';
import { useMemo } from 'react';
import {
  TRANSPORT_DOCUMENT_RULES_TABLE_KEY,
  useDeleteTransportDocumentRule,
  useTransportDocumentRulesTable,
} from '@/hooks/organization/transport-document-rules';
import type { TransportDocumentRuleRow } from '@/schemas/transport-document-rules';
import { AddTransportDocumentRuleDialog, EditTransportDocumentRuleDialog } from './forms/TransportDocumentRuleDialog';

// Where a rule applies: its region, else its whole country
function placeOf(row: TransportDocumentRuleRow): string {
  return row.jurisdiction ? row.jurisdiction.name : 'Whole country';
}

// `…/transport-documents` at the organization — the documents goods sent between our sites from a country, or one of its
// regions, must travel with once they are worth the threshold; a region's rule takes the place of its country's, and with no
// rule no document is needed
export const TransportDocumentRulesPage = () => {
  const queryClient = useQueryClient();
  const addDialog = useDialog();
  const rulesTableQuery = useTransportDocumentRulesTable();
  const deleteMutation = useDeleteTransportDocumentRule();

  const columns = useMemo<ColumnDef<TransportDocumentRuleRow>[]>(
    () => [
      {
        accessorKey: 'countryCode',
        header: 'Country',
        cell: ({ row }) => `${countryFlag(row.original.countryCode)} ${row.original.countryCode}`,
        enableSorting: true,
        size: 140,
      },
      {
        id: 'jurisdiction',
        header: 'Region',
        cell: ({ row }) => placeOf(row.original),
        size: 200,
      },
      {
        accessorKey: 'documentName',
        header: 'Document',
        enableSorting: true,
        meta: { grow: true },
      },
      {
        accessorKey: 'threshold',
        header: 'Threshold',
        cell: ({ row }) => <CurrencyCell value={row.original.threshold} />,
        enableSorting: true,
        size: 200,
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
                permission: ORG_TRANSPORT_DOCUMENTS.edit,
                dialog: {
                  title: 'Edit Transport Document Rule',
                  description: 'Consignments worth the threshold or more travel with the document.',
                  content: (close) => (
                    <EditTransportDocumentRuleDialog row={row.original} onSuccess={close} onCancel={close} />
                  ),
                },
              },
              {
                id: 'delete',
                icon: Trash2,
                label: 'Delete',
                variant: 'destructive',
                permission: ORG_TRANSPORT_DOCUMENTS.delete,
                confirm: {
                  title: `Remove the ${row.original.documentName} rule?`,
                  description: row.original.jurisdiction
                    ? "Consignments from this region follow their country's rule, if it has one."
                    : 'Consignments from this country no longer need the document, except from regions with a rule of their own.',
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
    [deleteMutation.mutateAsync],
  );

  const rulesTable = useDataTable({
    columns,
    slug: 'commerce-org-transport-document-rules',
    label: 'rule',
    query: rulesTableQuery,
    enableRowSelection: false,
    enableSorting: true,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: TRANSPORT_DOCUMENT_RULES_TABLE_KEY }),
  });

  const addAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={ORG_TRANSPORT_DOCUMENTS.add}
      startAdornment={<Plus className="size-4" />}
      onClick={addDialog.open}
    >
      Add Rule
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Transport Document Rules"
        description="The document a stock transfer must travel with once it is worth the threshold, by where it is sent from"
      />

      <DataTable
        table={rulesTable}
        permission={ORG_TRANSPORT_DOCUMENTS.view}
        toolbarActions={{ actions: addAction }}
        emptyStateConfig={{
          icon: Truck,
          title: 'No transport document rules',
          description: 'Stock transfers need no transport document. Add a rule where the law asks for one.',
          action: addAction,
        }}
      />

      <Dialog
        handle={addDialog}
        icon={Truck}
        title="Add Transport Document Rule"
        description="A region's rule takes the place of its country's."
        content={(close) => <AddTransportDocumentRuleDialog onSuccess={close} onCancel={close} />}
      />
    </div>
  );
};
