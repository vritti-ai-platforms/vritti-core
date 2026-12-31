import { useQueryClient } from '@tanstack/react-query';
import { PO_QUOTATIONS } from '@vritti/commerce-permissions/quotations';
import { Button } from '@vritti/quantum-ui/Button';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { DateFilter } from '@vritti/quantum-ui/Date';
import { DateRangeFilter } from '@vritti/quantum-ui/DateRange';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useDialogLink } from '@vritti/quantum-ui/hooks';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { Eye, FileText, Plus } from 'lucide-react';
import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { QuotationStatusBadge } from '@/components/quotations/QuotationStatusBadge';
import { NEW_QUOTATION_LINK } from '@/components/quotations/quotationLinks';
import { PO_QUOTATIONS_TABLE_KEY, useQuotationsTable } from '@/hooks/purchasing-org/quotations';
import { QUOTATION_STATUS_LABELS, QUOTATION_VALIDITY_LABELS, type QuotationData } from '@/schemas/quotations';
import { PurchaseFilter } from '@/selectors/purchase';
import { SupplierFilter } from '@/selectors/supplier';
import { CreateQuotationForm } from './forms/CreateQuotationForm';

const STATUS_OPTIONS = Object.entries(QUOTATION_STATUS_LABELS).map(([value, label]) => ({ label, value }));
const VALIDITY_OPTIONS = Object.entries(QUOTATION_VALIDITY_LABELS).map(([value, label]) => ({ label, value }));

// The purchasing organization's quotations from every supplier, newest first; a row opens its quotation
export const QuotationsTable = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createDialog = useDialog();
  const { available: canAdd } = usePermission(PO_QUOTATIONS.add);
  const { prefill } = useDialogLink(createDialog, NEW_QUOTATION_LINK, { keys: ['supplierId'], enabled: canAdd });
  const quotationsTableQuery = useQuotationsTable();

  const openQuotation = useCallback(
    (quotation: Pick<QuotationData, 'id' | 'quotationNumber'>) =>
      navigate(buildSlug(quotation.quotationNumber, quotation.id)),
    [navigate],
  );

  const columns = useMemo<ColumnDef<QuotationData>[]>(
    () => [
      {
        accessorKey: 'quotationNumber',
        header: 'Quotation',
        cell: ({ row }) => (
          <div className="flex flex-col">
            <span className="font-mono font-medium">{row.original.quotationNumber}</span>
            <span className="font-mono text-xs text-muted-foreground">{row.original.currencyCode}</span>
          </div>
        ),
        enableSorting: true,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <QuotationStatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'supplierName',
        header: 'Supplier',
        cell: ({ row }) => <StringCell value={row.original.supplierName} />,
        enableSorting: true,
      },
      {
        accessorKey: 'purchaseNumber',
        header: 'Purchase',
        cell: ({ row }) => <StringCell value={row.original.purchaseNumber} mono />,
      },
      {
        id: 'dates',
        header: 'Dates',
        columns: [
          {
            accessorKey: 'quotationDate',
            header: 'Quoted',
            cell: ({ row }) => <DateCell value={row.original.quotationDate} />,
            enableSorting: true,
          },
          {
            accessorKey: 'validFrom',
            header: 'Valid From',
            cell: ({ row }) => <DateCell value={row.original.validFrom} />,
            enableSorting: true,
          },
          {
            accessorKey: 'validTo',
            header: 'Valid To',
            cell: ({ row }) => <DateCell value={row.original.validTo} />,
            enableSorting: true,
          },
        ],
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
                permission: PO_QUOTATIONS.view,
                onClick: () => openQuotation(row.original),
              },
            ]}
          />
        ),
      },
    ],
    [openQuotation],
  );

  const quotationsTable = useDataTable({
    columns,
    query: quotationsTableQuery,
    slug: 'commerce-po-quotations',
    label: 'quotation',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PO_QUOTATIONS_TABLE_KEY }),
  });

  const addQuotationAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={PO_QUOTATIONS.add}
      startAdornment={<Plus className="size-4" />}
      onClick={createDialog.open}
    >
      Add Quotation
    </Button>
  );

  return (
    <>
      <DataTable
        table={quotationsTable}
        permission={PO_QUOTATIONS.view}
        searchConfig={{
          columns: [
            { id: 'quotationNumber', label: 'Quotation' },
            { id: 'supplierName', label: 'Supplier' },
          ],
          searchAll: true,
        }}
        contextBar={
          <>
            <SupplierFilter mode="context" placeholder="All suppliers" />
            <PurchaseFilter mode="context" placeholder="All purchases" />
            <DateFilter name="validOn" label="Valid on" mode="context" />
            <DateRangeFilter name="quotationDate" label="Quoted" mode="context" />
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
        filters={[<SelectFilter key="validity" name="validity" label="Validity" multiple options={VALIDITY_OPTIONS} />]}
        toolbarActions={{ actions: addQuotationAction }}
        emptyStateConfig={{
          icon: FileText,
          title: 'No quotations',
          description: 'Add a quotation you received from a supplier, then post it to update your prices.',
          action: addQuotationAction,
        }}
      />

      <Dialog
        handle={createDialog}
        className="max-w-2xl"
        icon={FileText}
        title="Add Quotation"
        description="Enter the quotation's details. You'll add its items next."
        content={(close) => (
          <CreateQuotationForm
            supplierId={prefill.supplierId}
            onSuccess={(created) => {
              close();
              openQuotation(created);
            }}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
