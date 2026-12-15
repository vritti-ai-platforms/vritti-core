import { SITE_STOCK_TRANSFERS } from '@vritti/commerce-permissions/stock-transfers';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { DropdownMenu } from '@vritti/quantum-ui/DropdownMenu';
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { MoreVertical, PackageCheck, PackageMinus, Pencil, Send, Truck } from 'lucide-react';
import type React from 'react';
import { useRequestStockTransfer, useStockTransferActions } from '@/hooks/site/stock-transfers';
import {
  StockTransferActionValues,
  type StockTransferDetail,
  StockTransferStatusValues,
} from '@/schemas/stock-transfers';
import { ChangeStockTransferNotesDialog } from './forms/ChangeStockTransferNotesDialog';
import { IssueStockTransferDialog } from './forms/IssueStockTransferDialog';
import { ReceiveStockTransferDialog } from './forms/ReceiveStockTransferDialog';
import { WriteOffStockTransferDialog } from './forms/WriteOffStockTransferDialog';

interface StockTransferHeaderActionsProps {
  transfer: StockTransferDetail;
  receiving: boolean;
}

// The supplying site's one action: issuing stock against the transfer
const SupplyingActions: React.FC<{ transfer: StockTransferDetail }> = ({ transfer }) => {
  const issueDialog = useDialog();
  const { data: actions } = useStockTransferActions(transfer.id);
  return (
    <>
      <Button
        size="sm"
        permission={SITE_STOCK_TRANSFERS.issue}
        startAdornment={<Truck className="size-4" />}
        onClick={issueDialog.open}
        disabled={!actions.availableActions.includes(StockTransferActionValues.ISSUE)}
        disabledTip={actions.blockers.issue ?? undefined}
      >
        Issue
      </Button>
      <Dialog
        handle={issueDialog}
        icon={Truck}
        className="sm:max-w-4xl"
        title={`Issue against "${transfer.transferNumber}"`}
        description={`The batches picked leave this site and are in transit to ${transfer.receivingSite.name} until it receives them.`}
        content={(close) => <IssueStockTransferDialog transfer={transfer} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};

// The receiving site's actions: its notes and writing off what will not arrive in an Actions menu, then its next step —
// requesting a draft, or receiving what is in transit — each disabled with the reason it can't run
const ReceivingActions: React.FC<{ transfer: StockTransferDetail }> = ({ transfer }) => {
  const confirm = useConfirm();
  const receiveDialog = useDialog();
  const { data: actions } = useStockTransferActions(transfer.id);
  const requestMutation = useRequestStockTransfer();
  const can = (action: (typeof StockTransferActionValues)[keyof typeof StockTransferActionValues]) =>
    actions.availableActions.includes(action);

  // Confirms and sends the draft to the supplying site
  const handleRequest = () => {
    void confirm({
      title: `Request "${transfer.transferNumber}"?`,
      description: `${transfer.supplyingSite.name} sees it as outgoing and issues what it holds; the items can no longer be changed.`,
      confirmLabel: 'Request',
      onConfirm: () => requestMutation.mutateAsync(transfer.id),
    });
  };

  return (
    <>
      <DropdownMenu
        align="end"
        trigger={{
          children: (
            <Button size="sm" variant="outline" endAdornment={<MoreVertical className="size-4" />}>
              Actions
            </Button>
          ),
        }}
        items={[
          {
            type: 'dialog',
            id: 'change-notes',
            icon: Pencil,
            label: 'Change Notes',
            permission: SITE_STOCK_TRANSFERS.edit,
            disabled: !can(StockTransferActionValues.EDIT),
            disabledTip: actions.blockers.edit ?? undefined,
            dialog: {
              title: 'Change Notes',
              description: 'Notes both sites see on this transfer.',
              content: (close) => (
                <ChangeStockTransferNotesDialog transfer={transfer} onSuccess={close} onCancel={close} />
              ),
            },
          },
          {
            type: 'dialog',
            id: 'write-off',
            icon: PackageMinus,
            label: 'Write Off',
            variant: 'destructive',
            permission: SITE_STOCK_TRANSFERS.receive,
            disabled: !can(StockTransferActionValues.RECEIVE),
            disabledTip: actions.blockers.receive ?? undefined,
            dialog: {
              title: 'Write Off Stock in Transit',
              description:
                'Stock that will not arrive comes off what is in transit to this site, with the reason saved.',
              className: 'sm:max-w-3xl',
              content: (close) => (
                <WriteOffStockTransferDialog transfer={transfer} onSuccess={close} onCancel={close} />
              ),
            },
          },
        ]}
      />
      {transfer.status === StockTransferStatusValues.DRAFT ? (
        <Button
          size="sm"
          permission={SITE_STOCK_TRANSFERS.request}
          startAdornment={<Send className="size-4" />}
          onClick={handleRequest}
          isLoading={requestMutation.isPending}
          disabled={!can(StockTransferActionValues.REQUEST)}
          disabledTip={actions.blockers.request ?? undefined}
        >
          Request
        </Button>
      ) : (
        <Button
          size="sm"
          permission={SITE_STOCK_TRANSFERS.receive}
          startAdornment={<PackageCheck className="size-4" />}
          onClick={receiveDialog.open}
          disabled={!can(StockTransferActionValues.RECEIVE)}
          disabledTip={actions.blockers.receive ?? undefined}
        >
          Receive
        </Button>
      )}
      <Dialog
        handle={receiveDialog}
        icon={PackageCheck}
        className="sm:max-w-3xl"
        title={`Receive "${transfer.transferNumber}"`}
        description="Put away what has arrived; anything not received stays in transit."
        content={(close) => <ReceiveStockTransferDialog transfer={transfer} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};

// The transfer's header actions for the side the session site is on; the primary step is rightmost
export const StockTransferHeaderActions: React.FC<StockTransferHeaderActionsProps> = ({ transfer, receiving }) => (
  <div className="flex items-center gap-2">
    {receiving ? <ReceivingActions transfer={transfer} /> : <SupplyingActions transfer={transfer} />}
  </div>
);
