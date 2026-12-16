import { PO_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { Badge } from '@vritti/quantum-ui/Badge';
import { Button } from '@vritti/quantum-ui/Button';
import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog, useSlugParams } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import { Ban, Send } from 'lucide-react';
import type React from 'react';
import { CancelStockTransferDialog } from '@/components/stock-transfers/CancelStockTransferDialog';
import { StockTransferIssuesTable } from '@/components/stock-transfers/StockTransferIssuesTable';
import { StockTransferItemsTable } from '@/components/stock-transfers/StockTransferItemsTable';
import { StockTransferOverview } from '@/components/stock-transfers/StockTransferOverview';
import { StockTransferReceiptsTable } from '@/components/stock-transfers/StockTransferReceiptsTable';
import {
  useCancelStockTransfer,
  useRequestStockTransfer,
  useStockTransfer,
  useStockTransferActions,
  useStockTransferCounts,
} from '@/hooks/purchasing-org/stock-transfers';
import {
  StockTransferActionValues,
  type StockTransferDetail,
  StockTransferStatusValues,
  stockTransferStatusConfig,
} from '@/schemas/stock-transfers';
import { binding } from './binding';

// Sends the draft to the supplying site, disabled with the reason it can't
const RequestAction: React.FC<{ transfer: StockTransferDetail }> = ({ transfer }) => {
  const confirm = useConfirm();
  const { data: actions } = useStockTransferActions(transfer.id);
  const requestMutation = useRequestStockTransfer();

  // Confirms and sends the draft to the supplying site
  const handleRequest = () => {
    void confirm({
      title: `Request "${transfer.transferNumber}"?`,
      description: `${transfer.supplyingSite.name} sees it as outgoing and issues what it holds to ${transfer.receivingSite.name}.`,
      confirmLabel: 'Request',
      onConfirm: () => requestMutation.mutateAsync(transfer.id),
    });
  };

  return (
    <Button
      size="sm"
      permission={PO_STOCK_TRANSFERS.request}
      startAdornment={<Send className="size-4" />}
      onClick={handleRequest}
      isLoading={requestMutation.isPending}
      disabled={!actions.availableActions.includes(StockTransferActionValues.REQUEST)}
      disabledTip={actions.blockers.request ?? undefined}
    >
      Request
    </Button>
  );
};

// Cancels the transfer while nothing of it is issued, so its allocations are open to order again
const CancelZone: React.FC<{ transfer: StockTransferDetail }> = ({ transfer }) => {
  const cancelDialog = useDialog();
  const { data: actions } = useStockTransferActions(transfer.id);
  const canCancel = actions.availableActions.includes(StockTransferActionValues.CANCEL);
  return (
    <>
      <DangerZone
        title="Cancel this transfer"
        description="Nothing is issued against it; its purchase items can then be ordered again."
        buttonText="Cancel Transfer"
        permission={PO_STOCK_TRANSFERS.delete}
        onClick={cancelDialog.open}
        disabled={!canCancel}
        warning={actions.blockers.cancel ?? undefined}
        showWarning={!canCancel}
      />
      <Dialog
        handle={cancelDialog}
        icon={Ban}
        title={`Cancel "${transfer.transferNumber}"?`}
        description={`${transfer.supplyingSite.name} will no longer issue against it.`}
        content={(close) => (
          <CancelStockTransferDialog
            transfer={transfer}
            useCancel={useCancelStockTransfer}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </>
  );
};

// `…/stock-transfers/:transferSlug` in a purchasing organization — one transfer its release raised: it requests the
// draft and cancels it before anything is issued; the sites issue, receive and write off
export const StockTransferDetailPage = () => {
  const { id } = useSlugParams('transferSlug');
  const { data: transfer } = useStockTransfer(id);
  const { data: counts, isLoading: countsLoading } = useStockTransferCounts(transfer.id);
  const status = stockTransferStatusConfig[transfer.status];
  const closed =
    transfer.status === StockTransferStatusValues.COMPLETED || transfer.status === StockTransferStatusValues.CANCELLED;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={transfer.transferNumber}
        titleSlot={<Badge variant={status.variant}>{status.label}</Badge>}
        description={`${transfer.supplyingSite.name} → ${transfer.receivingSite.name}`}
        actions={<RequestAction transfer={transfer} />}
      />

      <Tabs
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            permission: PO_STOCK_TRANSFERS.view,
            content: <StockTransferOverview transfer={transfer} />,
          },
          {
            value: 'items',
            label: 'Items',
            count: counts?.items,
            countLoading: countsLoading,
            permission: PO_STOCK_TRANSFERS.view,
            content: (
              <StockTransferItemsTable
                binding={binding}
                transferId={transfer.id}
                emptyDescription="Releasing purchase items puts them on this transfer."
              />
            ),
          },
          {
            value: 'issues',
            label: 'Issues',
            count: counts?.issues,
            countLoading: countsLoading,
            permission: PO_STOCK_TRANSFERS.view,
            content: <StockTransferIssuesTable binding={binding} transferId={transfer.id} />,
          },
          {
            value: 'receipts',
            label: 'Receipts',
            count: counts?.receipts,
            countLoading: countsLoading,
            permission: PO_STOCK_TRANSFERS.view,
            content: <StockTransferReceiptsTable binding={binding} transferId={transfer.id} />,
          },
        ]}
      />

      {!closed && <CancelZone transfer={transfer} />}
    </div>
  );
};
