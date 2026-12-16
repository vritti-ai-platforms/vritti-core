import { useQueryClient } from '@tanstack/react-query';
import { PO_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { Badge } from '@vritti/quantum-ui/Badge';
import {
  type ColumnDef,
  DataTable,
  DateCell,
  RowActions,
  StringCell,
  useDataTable,
} from '@vritti/quantum-ui/DataTable';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { SelectFilter } from '@vritti/quantum-ui/Select';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { ArrowLeftRight, Eye } from 'lucide-react';
import type React from 'react';
import { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  StockTransferProgressCell,
  StockTransferProgressHeader,
} from '@/components/stock-transfers/StockTransferProgressCell';
import { PO_STOCK_TRANSFERS_TABLE_KEY, useStockTransfersTable } from '@/hooks/purchasing-org/stock-transfers';
import {
  type StockTransferSite,
  type StockTransferTableRow,
  stockTransferStatusConfig,
} from '@/schemas/stock-transfers';
import { SiteFilter } from '@/selectors/site';
import { SupplierFilter } from '@/selectors/supplier';

const STATUS_OPTIONS = Object.entries(stockTransferStatusConfig).map(([value, { label }]) => ({ label, value }));

// A site on a transfer, with its code
const SiteCell: React.FC<{ site: StockTransferSite }> = ({ site }) => (
  <div className="flex flex-col items-center">
    <span>{site.name}</span>
    <StringCell value={site.code} mono className="text-xs text-muted-foreground" />
  </div>
);

// `…/stock-transfers` in a purchasing organization — the transfers its releases raised from one of its sites to another,
// in the caller's purchasing groups, newest first; a row opens its transfer to request or cancel it
export const StockTransfersPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const stockTransfersTableQuery = useStockTransfersTable();

  const openTransfer = useCallback(
    (transfer: Pick<StockTransferTableRow, 'id' | 'transferNumber'>) =>
      navigate(buildSlug(transfer.transferNumber, transfer.id)),
    [navigate],
  );

  const columns = useMemo<ColumnDef<StockTransferTableRow>[]>(
    () => [
      {
        accessorKey: 'transferNumber',
        header: 'Transfer',
        cell: ({ row }) => <StringCell value={row.original.transferNumber} mono />,
        enableSorting: true,
        size: 180,
      },
      {
        id: 'supplyingSite',
        header: 'From',
        cell: ({ row }) => <SiteCell site={row.original.supplyingSite} />,
        enableSorting: false,
        size: 200,
      },
      {
        id: 'receivingSite',
        header: 'To',
        cell: ({ row }) => <SiteCell site={row.original.receivingSite} />,
        enableSorting: false,
        size: 200,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => {
          const { label, variant } = stockTransferStatusConfig[row.original.status];
          return <Badge variant={variant}>{label}</Badge>;
        },
        size: 130,
      },
      {
        accessorKey: 'requestedAt',
        header: 'Requested',
        cell: ({ row }) => <DateCell value={row.original.requestedAt} />,
        enableSorting: true,
        size: 140,
      },
      {
        id: 'progress',
        header: () => <StockTransferProgressHeader />,
        size: 380,
        meta: { grow: true, label: 'Progress' },
        cell: ({ row }) => (
          <StockTransferProgressCell itemCount={row.original.itemCount} progress={row.original.progress} />
        ),
        enableSorting: false,
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <RowActions
            actions={[
              {
                id: 'view',
                icon: Eye,
                label: 'View',
                permission: PO_STOCK_TRANSFERS.view,
                onClick: () => openTransfer(row.original),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [openTransfer],
  );

  const stockTransfersTable = useDataTable({
    columns,
    slug: 'commerce-po-stock-transfers',
    label: 'stock transfer',
    query: stockTransfersTableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: PO_STOCK_TRANSFERS_TABLE_KEY }),
  });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Stock Transfers"
        description="Stock our sites send each other for your purchases: request drafts and follow them through issue and receipt"
      />

      <DataTable
        table={stockTransfersTable}
        permission={PO_STOCK_TRANSFERS.view}
        contextBar={
          <SelectFilter key="status" name="status" label="Status" multiple options={STATUS_OPTIONS} mode="context" />
        }
        searchConfig={{
          columns: [
            { id: 'transferNumber', label: 'Transfer Number' },
            { id: 'supplierName', label: 'Supplier' },
          ],
          searchAll: true,
        }}
        filters={[
          <SiteFilter key="supplyingSiteId" name="supplyingSiteId" label="From" />,
          <SiteFilter key="siteId" name="siteId" label="To" />,
          <SupplierFilter key="supplierId" />,
        ]}
        emptyStateConfig={{
          icon: ArrowLeftRight,
          title: 'No stock transfers',
          description: 'Releasing purchase items allocated to one of our sites puts them on a draft transfer here.',
        }}
      />
    </div>
  );
};
