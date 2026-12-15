import { Button } from '@vritti/quantum-ui/Button';
import { DropdownMenu, type MenuItem } from '@vritti/quantum-ui/DropdownMenu';
import { FileCheck, FileX, ListOrdered, MoreVertical, PackageCheck, Pencil } from 'lucide-react';
import type React from 'react';
import {
  type PurchaseAction,
  type PurchaseActions,
  PurchaseActionValues,
  type PurchaseDetail,
  purchaseStatusConfig,
} from '@/schemas/purchases';
import { isProcessing, type ProcessingPurchasesBinding, type PurchasesBinding } from './bindings';
import { ChangePurchaseMinQuotationsDialog } from './forms/ChangePurchaseMinQuotationsDialog';
import { ChangePurchaseNotesDialog } from './forms/ChangePurchaseNotesDialog';
import { ClosePurchaseDialog } from './forms/ClosePurchaseDialog';
import { DisablePurchaseQuotationsDialog } from './forms/DisablePurchaseQuotationsDialog';
import { EnablePurchaseQuotationsDialog } from './forms/EnablePurchaseQuotationsDialog';
import { purchaseChangeTip } from './purchaseState';

interface PurchaseDetailActionsProps {
  binding: PurchasesBinding;
  purchase: PurchaseDetail;
}

// The Actions menu entries of the workspace that buys the purchase: whether it requires quotations, and closing it once
// goods are received
function processingItems(
  binding: ProcessingPurchasesBinding,
  purchase: PurchaseDetail,
  actions: PurchaseActions,
): MenuItem[] {
  const { permissions } = binding;
  const closeBlocker = actions.blockers.close;
  const closedTip = `The purchase is ${purchaseStatusConfig[purchase.status].label.toLowerCase()}.`;
  const can = (action: PurchaseAction) => actions.availableActions.includes(action);
  return [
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
          <EnablePurchaseQuotationsDialog binding={binding} purchase={purchase} onSuccess={close} onCancel={close} />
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
          <ChangePurchaseMinQuotationsDialog binding={binding} purchase={purchase} onSuccess={close} onCancel={close} />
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
          <DisablePurchaseQuotationsDialog binding={binding} purchase={purchase} onSuccess={close} onCancel={close} />
        ),
      },
    },
    { type: 'separator' },
    {
      type: 'dialog',
      id: 'close',
      icon: PackageCheck,
      label: 'Close Purchase',
      permission: binding.processing.permissions.close,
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
  ];
}

// The purchase's own actions in an Actions menu: its notes, and for the workspace that buys it whether it requires
// quotations and closing it once goods are received; each stays visible and says why when it can't run. Items are
// released for ordering from the Items tab
export const PurchaseDetailActions: React.FC<PurchaseDetailActionsProps> = ({ binding, purchase }) => {
  const { permissions } = binding;
  const { data: actions } = binding.usePurchaseActions(purchase.id);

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
            disabled: !actions.availableActions.includes(PurchaseActionValues.CHANGE_NOTES),
            disabledTip: purchaseChangeTip(binding, purchase),
            dialog: {
              title: 'Change Notes',
              description: 'Notes everyone working on this purchase sees.',
              content: (close) => (
                <ChangePurchaseNotesDialog binding={binding} purchase={purchase} onSuccess={close} onCancel={close} />
              ),
            },
          },
          ...(isProcessing(binding) ? processingItems(binding, purchase, actions) : []),
        ]}
      />
    </div>
  );
};
