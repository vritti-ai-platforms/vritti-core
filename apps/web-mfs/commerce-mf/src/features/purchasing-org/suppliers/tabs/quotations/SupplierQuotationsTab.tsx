import { useQueryClient } from '@tanstack/react-query';
import { PO_QUOTATIONS } from '@vritti/commerce-permissions/quotations';
import { PO_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { useFeaturePaths } from '@vritti/platform-ui';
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
import { dialogLink } from '@vritti/quantum-ui/hooks';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { Eye, FileText, Plus } from 'lucide-react';
import type React from 'react';
import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { QuotationStatusBadge } from '@/components/quotations/QuotationStatusBadge';
import { NEW_QUOTATION_LINK } from '@/components/quotations/quotationLinks';
import { PO_SUPPLIER_QUOTATIONS_TABLE_KEY, useSupplierQuotationsTable } from '@/hooks/purchasing-org/suppliers';
import { QUOTATION_STATUS_LABELS, QUOTATION_VALIDITY_LABELS, type QuotationData } from '@/schemas/quotations';
import { PurchaseFilter } from '@/selectors/purchase';
import { quotationPath, quotationsPath } from '@/utils/featurePaths';

const STATUS_OPTIONS = Object.entries(QUOTATION_STATUS_LABELS).map(([value, label]) => ({ label, value }));
const VALIDITY_OPTIONS = Object.entries(QUOTATION_VALIDITY_LABELS).map(([value, label]) => ({ label, value }));

interface SupplierQuotationsTabProps {
  supplierId: string;
}

// The supplier's quotations to the purchasing organization, newest first; View opens one in Quotations
export const SupplierQuotationsTab: React.FC<SupplierQuotationsTabProps> = ({ supplierId }) => {
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const queryClient = useQueryClient();
  const quotationsTableQuery = useSupplierQuotationsTable(supplierId);

  const openQuotation = useCallback(
    (quotation: Pick<QuotationData, 'id' | 'quotationNumber'>) => {
      const path = quotationPath(featurePaths, quotation);
      if (path) navigate(path);
    },
    [navigate, featurePaths],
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
    slug: `commerce-po-supplier-${supplierId}-quotations`,
    label: 'quotation',
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PO_SUPPLIER_QUOTATIONS_TABLE_KEY(supplierId) }),
  });

  const newQuotationPath = quotationsPath(featurePaths, dialogLink(NEW_QUOTATION_LINK, { supplierId }));
  const addQuotationAction = newQuotationPath && (
    <Button
      shortcut="n"
      size="sm"
      permission={PO_QUOTATIONS.add}
      startAdornment={<Plus className="size-4" />}
      onClick={() => navigate(newQuotationPath)}
    >
      Add Quotation
    </Button>
  );

  return (
    <DataTable
      table={quotationsTable}
      mode="tab"
      permission={PO_SUPPLIERS.quotations.view}
      searchConfig={{ columns: [{ id: 'quotationNumber', label: 'Quotation' }], searchAll: true }}
      contextBar={
        <>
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
        description: 'Add a quotation you received from this supplier, then post it to update your prices.',
        action: addQuotationAction,
      }}
    />
  );
};
