import { useQueryClient } from '@tanstack/react-query';
import { LE_IMPORT_CONSIGNMENTS } from '@vritti/commerce-permissions/import-consignments';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { countryFlag } from '@vritti/quantum-ui/selects/iso-country';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Eye, Plus, Ship } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ImportConsignmentStatusBadge } from '@/components/import-consignments/ImportConsignmentStatusBadge';
import { LE_IMPORT_CONSIGNMENTS_TABLE_KEY, useImportConsignmentsTable } from '@/hooks/legal-entity/import-consignments';
import { type ImportConsignment, importConsignmentStatusConfig } from '@/schemas/import-consignments';
import { SiteFilter } from '@/selectors/site';
import { CreateImportConsignmentForm } from './forms/CreateImportConsignmentForm';

const STATUS_OPTIONS = Object.entries(importConsignmentStatusConfig).map(([value, { label }]) => ({ label, value }));

// The goods coming to the legal entity's sites from abroad, consignment by consignment
export const ImportConsignmentsPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createDialog = useDialog();
  const consignmentsTableQuery = useImportConsignmentsTable();

  const openConsignment = useCallback(
    (consignment: Pick<ImportConsignment, 'id' | 'consignmentNumber'>) =>
      navigate(buildSlug(consignment.consignmentNumber, consignment.id)),
    [navigate],
  );

  const columns = useMemo<ColumnDef<ImportConsignment>[]>(
    () => [
      {
        accessorKey: 'consignmentNumber',
        header: 'Consignment',
        cell: ({ row }) => <StringCell value={row.original.consignmentNumber} mono />,
        enableSorting: true,
      },
      { accessorKey: 'siteName', header: 'Site' },
      {
        accessorKey: 'supplierNames',
        header: 'Suppliers',
        cell: ({ row }) => <StringCell value={row.original.supplierNames.join(', ')} />,
        meta: { grow: true },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <ImportConsignmentStatusBadge status={row.original.status} />,
        enableSorting: true,
      },
      {
        accessorKey: 'countryCode',
        header: 'Into',
        cell: ({ row }) => `${countryFlag(row.original.countryCode)} ${row.original.countryCode}`,
      },
      {
        accessorKey: 'transportDocumentNumber',
        header: 'Transport Document',
        cell: ({ row }) => <StringCell value={row.original.transportDocumentNumber} mono />,
      },
      {
        accessorKey: 'expectedArrivalDate',
        header: 'Expected Arrival',
        cell: ({ row }) => <DateCell value={row.original.expectedArrivalDate} />,
        enableSorting: true,
      },
      {
        accessorKey: 'declarationNumber',
        header: 'Customs Declaration',
        cell: ({ row }) => <StringCell value={row.original.declarationNumber} mono />,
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
                id: 'view',
                icon: Eye,
                label: 'View',
                permission: LE_IMPORT_CONSIGNMENTS.view,
                onClick: () => openConsignment(row.original),
              },
            ]}
          />
        ),
      },
    ],
    [openConsignment],
  );

  const consignmentsTable = useDataTable({
    columns,
    query: consignmentsTableQuery,
    slug: 'commerce-le-import-consignments',
    label: 'import consignment',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: LE_IMPORT_CONSIGNMENTS_TABLE_KEY }),
  });

  const createAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={LE_IMPORT_CONSIGNMENTS.add}
      startAdornment={<Plus className="size-4" />}
      onClick={createDialog.open}
    >
      New Import
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Imports"
        description="Goods coming from abroad, with their freight, insurance, duty and customs declarations"
      />
      <DataTable
        table={consignmentsTable}
        permission={LE_IMPORT_CONSIGNMENTS.view}
        contextBar={
          <>
            <SiteFilter name="sites" label="Sites" placeholder="All sites" mode="context" multiple />
            <SelectFilter
              name="status"
              label="Status"
              multiple
              options={STATUS_OPTIONS}
              placeholder="All"
              mode="context"
            />
          </>
        }
        searchConfig={{
          columns: [
            { id: 'consignmentNumber', label: 'Consignment' },
            { id: 'transportDocumentNumber', label: 'Transport Document' },
          ],
          searchAll: true,
        }}
        toolbarActions={{ actions: createAction }}
        emptyStateConfig={{
          icon: Ship,
          title: 'No imports',
          description: 'Put the inbound deliveries arriving from abroad together on an import.',
          action: createAction,
        }}
      />
      <Dialog
        handle={createDialog}
        icon={Ship}
        title="New Import"
        className="max-w-2xl"
        description="The deliveries that travel together and go through customs under one declaration."
        content={(close) => (
          <CreateImportConsignmentForm
            onSuccess={(consignment) => {
              close();
              openConsignment(consignment);
            }}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
