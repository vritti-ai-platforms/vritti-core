import { useQueryClient } from '@tanstack/react-query';
import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { Badge } from '@vritti/quantum-ui/Badge';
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
import { buildSlug } from '@vritti/quantum-ui/slug';
import { ArrowLeftRight, Eye, Plus } from 'lucide-react';
import type React from 'react';
import { useCallback, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  StockTransferProgressCell,
  StockTransferProgressHeader,
} from '@/components/stock-transfers/StockTransferProgressCell';
import { STOCK_TRANSFERS_TABLE_KEY, useStockTransfersTable } from '@/hooks/site/stock-transfers';
import {
  type StockTransferSite,
  type StockTransferTableRow,
  type StockTransferView,
  StockTransferViewValues,
  stockTransferStatusConfig,
  stockTransferViewConfig,
} from '@/schemas/stock-transfers';
import { SupplierFilter } from '@/selectors/supplier';
import { CreateStockTransferDialog } from './forms/CreateStockTransferDialog';

const STATUS_OPTIONS = Object.entries(stockTransferStatusConfig).map(([value, { label }]) => ({ label, value }));

const VIEW_OPTIONS = Object.entries(stockTransferViewConfig).map(([value, { label }]) => ({ label, value }));

// The other site on a transfer, with its code
const SiteCell: React.FC<{ site: StockTransferSite }> = ({ site }) => (
  <div className="flex flex-col items-center">
    <span>{site.name}</span>
    <StringCell value={site.code} mono className="text-xs text-muted-foreground" />
  </div>
);

// `…/stock-transfers` at a site — the transfers it asks our other sites for (Incoming), and those other sites ask it
// for (Outgoing), newest first; New Transfer asks an internal supplier's site for stock, and a row opens its transfer
export const StockTransfersPage = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createDialog = useDialog();
  // The view is a request parameter, not saved with the table: the list opens on what comes into the site
  const [view, setView] = useState<StockTransferView>(StockTransferViewValues.INCOMING);
  const incoming = view === StockTransferViewValues.INCOMING;
  const stockTransfersTableQuery = useStockTransfersTable(view);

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
      incoming
        ? {
            id: 'supplyingSite',
            header: 'From',
            cell: ({ row }) => <SiteCell site={row.original.supplyingSite} />,
            enableSorting: false,
            size: 200,
          }
        : {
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
                permission: SITE_STOCK_TRANSFERS.view,
                onClick: () => openTransfer(row.original),
              },
            ]}
          />
        ),
        enableSorting: false,
        enableHiding: false,
      },
    ],
    [incoming, openTransfer],
  );

  const stockTransfersTable = useDataTable({
    columns,
    slug: 'commerce-site-stock-transfers',
    label: 'stock transfer',
    query: stockTransfersTableQuery,
    enableRowSelection: false,
    enableSorting: true,
    enableMultiSort: false,
    onStatePush: () => queryClient.invalidateQueries({ queryKey: STOCK_TRANSFERS_TABLE_KEY }),
  });

  const newTransferAction = (
    <Button
      shortcut="n"
      size="sm"
      permission={SITE_STOCK_TRANSFERS.add}
      startAdornment={<Plus className="size-4" />}
      onClick={createDialog.open}
      disabled={!incoming}
      disabledTip="Transfers are raised by the site that receives them; switch to Incoming."
    >
      New Transfer
    </Button>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Stock Transfers"
        description="Ask our other sites for stock, issue what they ask this site for, and receive what is in transit"
      />

      <DataTable
        table={stockTransfersTable}
        permission={SITE_STOCK_TRANSFERS.view}
        contextBar={
          <>
            <SelectFilter
              key="view"
              name="view"
              label="Show"
              options={VIEW_OPTIONS}
              clearable={false}
              value={view}
              onChange={(result) =>
                setView(
                  result?.value === StockTransferViewValues.OUTGOING
                    ? StockTransferViewValues.OUTGOING
                    : StockTransferViewValues.INCOMING,
                )
              }
              mode="context"
            />
            <SelectFilter key="status" name="status" label="Status" multiple options={STATUS_OPTIONS} mode="context" />
          </>
        }
        searchConfig={{
          columns: [{ id: 'transferNumber', label: 'Transfer Number' }],
          searchAll: true,
        }}
        filters={[<SupplierFilter key="supplierId" />]}
        toolbarActions={{ actions: newTransferAction }}
        emptyStateConfig={{
          icon: ArrowLeftRight,
          title: incoming ? 'No incoming transfers' : 'No outgoing transfers',
          description: incoming
            ? 'Ask one of our other sites for the stock this site needs.'
            : 'No other site has asked this site for stock yet.',
          action: incoming ? newTransferAction : undefined,
        }}
      />

      <Dialog
        handle={createDialog}
        icon={ArrowLeftRight}
        title="New Transfer"
        description="Ask one of our other sites for stock; add the items next, then request it."
        content={(close) => (
          <CreateStockTransferDialog
            onSuccess={(transfer) => {
              close();
              openTransfer(transfer);
            }}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
