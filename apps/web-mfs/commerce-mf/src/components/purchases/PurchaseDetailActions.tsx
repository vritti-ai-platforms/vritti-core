import { Button } from '@vritti/quantum-ui/Button';
import { DropdownMenu } from '@vritti/quantum-ui/DropdownMenu';
import {
  ChevronDown,
  FileCheck,
  FileX,
  ListOrdered,
  MoreVertical,
  PackageCheck,
  Pencil,
  ReceiptText,
  Truck,
} from 'lucide-react';
import type React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  type PurchaseAction,
  PurchaseActionValues,
  type PurchaseDetail,
  PurchaseStatusValues,
  purchaseStatusConfig,
} from '@/schemas/purchases';
import { workspaceBase } from '@/utils/workspace';
import type { PurchasesBinding } from './bindings';
import { newDirectReceiptPath, purchasesPath } from './documentPaths';
import { ChangePurchaseMinQuotationsDialog } from './forms/ChangePurchaseMinQuotationsDialog';
import { ChangePurchaseNotesDialog } from './forms/ChangePurchaseNotesDialog';
import { ClosePurchaseDialog } from './forms/ClosePurchaseDialog';
import { DisablePurchaseQuotationsDialog } from './forms/DisablePurchaseQuotationsDialog';
import { EnablePurchaseQuotationsDialog } from './forms/EnablePurchaseQuotationsDialog';
import { receiveWithInvoiceSearch } from './receive-with-invoices/receiveWithInvoiceSearch';

interface PurchaseDetailActionsProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
}

// The purchase's own actions: an Actions menu for its notes, whether it requires quotations, and closing it once goods
// are received, beside Receive for suppliers received directly or with their invoice at the purchase's site; each stays
// visible and says why when it can't run. Items are released for ordering from the Items tab
export const PurchaseDetailActions: React.FC<PurchaseDetailActionsProps> = ({ binding, purchase }) => {
  const { permissions } = binding;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { data: actions } = binding.usePurchaseActions(purchase.id);
  const closeBlocker = actions.blockers.close;
  const closedTip = `The purchase is ${purchaseStatusConfig[purchase.status].label.toLowerCase()}.`;
  const can = (action: PurchaseAction) => actions.availableActions.includes(action);
  const workspace = workspaceBase(pathname);
  // A site receives at itself; the legal entity names the purchase's site
  const receiveSiteId = binding.spansSites ? purchase.siteId : undefined;
  const isReceiving = purchase.status === PurchaseStatusValues.OPEN && purchase.receivingClosedAt === null;
  const receiveTip = purchase.receivingClosedAt === null ? closedTip : 'The purchase is closed for receiving.';

  return (
    <div className="flex items-center gap-2">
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
            permission: permissions.edit,
            disabled: !can(PurchaseActionValues.CHANGE_NOTES),
            disabledTip: closedTip,
            dialog: {
              title: 'Change Notes',
              description: 'Notes everyone working on this purchase sees.',
              content: (close) => (
                <ChangePurchaseNotesDialog binding={binding} purchase={purchase} onSuccess={close} onCancel={close} />
              ),
            },
          },
          {
            type: 'dialog',
            id: 'enable-quotations',
            icon: FileCheck,
            label: 'Enable Quotations',
            permission: permissions.edit,
            hidden: purchase.quotationsRequired,
            disabled: !can(PurchaseActionValues.ENABLE_QUOTATIONS),
            disabledTip: actions.blockers.enableQuotations ?? undefined,
            dialog: {
              title: 'Enable Quotations',
              description:
                'Items are then allocated from posted quotation lines, and an item is released only once it has enough quotations.',
              content: (close) => (
                <EnablePurchaseQuotationsDialog
                  binding={binding}
                  purchase={purchase}
                  onSuccess={close}
                  onCancel={close}
                />
              ),
            },
          },
          {
            type: 'dialog',
            id: 'change-min-quotations',
            icon: ListOrdered,
            label: 'Change Minimum Quotations',
            permission: permissions.edit,
            hidden: !purchase.quotationsRequired,
            disabled: !can(PurchaseActionValues.CHANGE_MIN_QUOTATIONS),
            disabledTip: closedTip,
            dialog: {
              title: 'Change Minimum Quotations',
              description: 'How many posted quotations each item needs before it is released.',
              content: (close) => (
                <ChangePurchaseMinQuotationsDialog
                  binding={binding}
                  purchase={purchase}
                  onSuccess={close}
                  onCancel={close}
                />
              ),
            },
          },
          {
            type: 'dialog',
            id: 'disable-quotations',
            icon: FileX,
            label: 'Disable Quotations',
            permission: permissions.edit,
            hidden: !purchase.quotationsRequired,
            disabled: !can(PurchaseActionValues.DISABLE_QUOTATIONS),
            disabledTip: closedTip,
            dialog: {
              title: 'Disable Quotations',
              description: 'Items can then be allocated to suppliers directly, without quotations.',
              content: (close) => (
                <DisablePurchaseQuotationsDialog
                  binding={binding}
                  purchase={purchase}
                  onSuccess={close}
                  onCancel={close}
                />
              ),
            },
          },
          { type: 'separator' },
          {
            type: 'dialog',
            id: 'close',
            icon: PackageCheck,
            label: 'Close Purchase',
            permission: permissions.close,
            disabled: closeBlocker !== null,
            disabledTip: closeBlocker ?? undefined,
            dialog: {
              title: `Close "${purchase.purchaseNumber}"?`,
              description:
                'What is still open on its purchase orders comes off them and nothing more is expected; allocations never ordered are dropped, and it completes once what it received is invoiced.',
              content: (close) => (
                <ClosePurchaseDialog binding={binding} purchase={purchase} onSuccess={close} onCancel={close} />
              ),
            },
          },
        ]}
      />
      <DropdownMenu
        align="end"
        trigger={{
          children: (
            <Button size="sm" permission={permissions.receive} endAdornment={<ChevronDown className="size-4" />}>
              Receive
            </Button>
          ),
        }}
        items={[
          {
            type: 'item',
            id: 'direct-receipt',
            icon: Truck,
            label: 'Direct Receipt',
            permission: permissions.receive,
            disabled: !isReceiving,
            disabledTip: receiveTip,
            onClick: () => navigate(newDirectReceiptPath(workspace, { siteId: receiveSiteId })),
          },
          {
            type: 'item',
            id: 'receive-with-invoice',
            icon: ReceiptText,
            label: 'Receive with Invoice',
            permission: permissions.receive,
            disabled: !isReceiving,
            disabledTip: receiveTip,
            onClick: () =>
              navigate(
                `${purchasesPath(workspace)}/receive-with-invoices/new${receiveWithInvoiceSearch({ siteId: receiveSiteId })}`,
              ),
          },
        ]}
      />
    </div>
  );
};
