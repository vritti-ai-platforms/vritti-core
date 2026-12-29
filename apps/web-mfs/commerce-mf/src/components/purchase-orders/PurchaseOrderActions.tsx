import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { DropdownMenu, type MenuItem } from '@vritti/quantum-ui/DropdownMenu';
import { useConfirm, useDialog, useWorkspaceCurrency } from '@vritti/quantum-ui/hooks';
import {
  Ban,
  CalendarClock,
  CheckCircle2,
  Mail,
  MoreVertical,
  PackageX,
  Pencil,
  Printer,
  RotateCcw,
  Send,
  Trash2,
  Truck,
  Wallet,
  XCircle,
} from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import { purchaseLockTip } from '@/components/purchases/purchaseDocuments';
import {
  type ManualPurchaseOrderStatus,
  nextPurchaseOrderStatusAction,
  type PurchaseOrderDetail,
  type PurchaseOrderStatus,
  PurchaseOrderStatusValues,
  purchaseOrderStatusConfig,
} from '@/schemas/purchase-orders';
import type { PurchaseOrdersBinding } from './bindings';
import { ChangeConversionRateDialog } from './forms/ChangeConversionRateDialog';
import { ChangeExchangeRateDialog } from './forms/ChangeExchangeRateDialog';
import { ChangeSupplierDialog } from './forms/ChangeSupplierDialog';
import { RejectPurchaseOrderDialog } from './forms/RejectPurchaseOrderDialog';
import { SendEmailDialog } from './forms/SendEmailDialog';
import { UpdateNotesDialog } from './forms/UpdateNotesDialog';
import { UpdateTaxDateDialog } from './forms/UpdateTaxDateDialog';
import { OTHER_GROUP_ORDER_TIP } from './otherGroup';

const OPEN_STATUSES: PurchaseOrderStatus[] = [
  PurchaseOrderStatusValues.DRAFT,
  PurchaseOrderStatusValues.SENT,
  PurchaseOrderStatusValues.CONFIRMED,
];
const CANCELLABLE_STATUSES: PurchaseOrderStatus[] = [
  PurchaseOrderStatusValues.SENT,
  PurchaseOrderStatusValues.CONFIRMED,
];
const TAX_DATE_EDITABLE_STATUSES: PurchaseOrderStatus[] = [
  PurchaseOrderStatusValues.DRAFT,
  PurchaseOrderStatusValues.SENT,
  PurchaseOrderStatusValues.CONFIRMED,
];
const SENDABLE_STATUSES: PurchaseOrderStatus[] = [PurchaseOrderStatusValues.DRAFT, PurchaseOrderStatusValues.APPROVED];
const IN_APPROVAL_STATUSES: PurchaseOrderStatus[] = [
  PurchaseOrderStatusValues.PENDING_APPROVAL,
  PurchaseOrderStatusValues.APPROVED,
];
const IN_APPROVAL_TIP = 'Move the purchase order back to draft before changing it.';

interface PurchaseOrderActionsProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
  hasLines: boolean;
}

// Opens a downloaded PDF in a new tab, releasing it once the tab has had time to load it
function openPdf(pdf: Blob) {
  const url = URL.createObjectURL(pdf);
  window.open(url, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

// Disables a change on an order another purchasing group buys; printing it stays open
function lockForOtherGroup(item: MenuItem): MenuItem {
  if ((item.type === 'item' || item.type === 'dialog') && item.id !== 'print-pdf') {
    return { ...item, disabled: true, disabledTip: OTHER_GROUP_ORDER_TIP };
  }
  return item;
}

// The order's header actions: sending and its approval, its next manual step and the Actions menu
export const PurchaseOrderActions: React.FC<PurchaseOrderActionsProps> = ({ binding, purchaseOrder, hasLines }) => {
  const { permissions, receiveOnly = false } = binding;
  const navigate = useNavigate();
  const confirm = useConfirm();
  const leCurrencyCode = useWorkspaceCurrency();
  const rejectDialog = useDialog();
  const updateStatusMutation = binding.useUpdateStatus();
  const sendMutation = binding.useSend();
  const approveMutation = binding.useApprove();
  const backToDraftMutation = binding.useBackToDraft();
  const completeDeliveryMutation = binding.useCompleteDelivery();
  const deleteMutation = binding.useDelete();
  const { data: deliveryCosts } = binding.useDeliveryCosts(purchaseOrder.id);
  const downloadPdfMutation = binding.useDownloadPdf({ onSuccess: openPdf });

  const { status, poNumber } = purchaseOrder;
  const nextAction = nextPurchaseOrderStatusAction[status];
  const confirmsOrder = nextAction?.status === PurchaseOrderStatusValues.CONFIRMED;
  const isOpen = OPEN_STATUSES.includes(status);
  const isPricingLocked = purchaseOrder.hasPostedGoodsReceipt;
  const isInApproval = IN_APPROVAL_STATUSES.includes(status);
  // A PO to one of our sites is confirmed rather than sent, and that site supplies it
  const isInternal = purchaseOrder.supplyingSiteId !== null;
  // A purchase's order keeps the supplier, currency and rates the purchase gave it
  const purchaseLock = purchaseLockTip(purchaseOrder.purchases);

  // Confirms and applies a manual status step
  const handleStatusChange = (nextStatus: ManualPurchaseOrderStatus, label: string) => {
    void confirm({
      title: `${label}?`,
      description: `"${poNumber}" will move to "${purchaseOrderStatusConfig[nextStatus].label}".`,
      confirmLabel: label,
      onConfirm: () => updateStatusMutation.mutateAsync({ id: purchaseOrder.id, status: nextStatus }),
    });
  };

  // Confirms and sends the order: a draft goes for approval first when its supplier's settings ask for it. One to a site
  // of ours is confirmed instead, placing that site's order to supply it
  const handleSend = () => {
    const isApproved = status === PurchaseOrderStatusValues.APPROVED;
    if (isInternal) {
      void confirm({
        title: `Confirm "${poNumber}"?`,
        description: isApproved
          ? `${purchaseOrder.supplierName} gets an order to supply "${poNumber}" as it was approved.`
          : `${purchaseOrder.supplierName} gets an order to supply "${poNumber}", or it waits for approval first when the supplier's settings at this site ask for it.`,
        confirmLabel: 'Confirm',
        onConfirm: () => sendMutation.mutateAsync(purchaseOrder.id),
      });
      return;
    }
    void confirm({
      title: `Send "${poNumber}"?`,
      description: isApproved
        ? `"${poNumber}" was approved and goes to the supplier as it is.`
        : `"${poNumber}" goes to the supplier, or waits for approval first when the supplier's settings at this site ask for it.`,
      confirmLabel: 'Send',
      onConfirm: () => sendMutation.mutateAsync(purchaseOrder.id),
    });
  };

  // Confirms and approves the order so it can be sent
  const handleApprove = () => {
    void confirm({
      title: `Approve "${poNumber}"?`,
      description: `"${poNumber}" can then be sent to ${purchaseOrder.supplierName} as it is.`,
      confirmLabel: 'Approve',
      onConfirm: () => approveMutation.mutateAsync(purchaseOrder.id),
    });
  };

  // Confirms and moves the approved order back to draft so it can be changed
  const handleBackToDraft = () => {
    void confirm({
      title: `Move "${poNumber}" back to draft?`,
      description: `Its approval is dropped; "${poNumber}" needs sending, and approving where required, again.`,
      confirmLabel: 'Back to Draft',
      onConfirm: () => backToDraftMutation.mutateAsync(purchaseOrder.id),
    });
  };

  // Confirms and cancels the order
  const handleCancelOrder = () => {
    void confirm({
      title: `Cancel "${poNumber}"?`,
      description: `"${poNumber}" will be marked as cancelled and can no longer be received against. This cannot be undone.`,
      confirmLabel: 'Cancel Order',
      variant: 'destructive',
      onConfirm: () =>
        updateStatusMutation.mutateAsync({ id: purchaseOrder.id, status: PurchaseOrderStatusValues.CANCELLED }),
    });
  };

  // Confirms and marks the order delivery completed short of its ordered quantities
  const handleCompleteDelivery = () => {
    void confirm({
      title: `Mark "${poNumber}" delivery completed?`,
      description: isInternal
        ? 'No further goods receipts will be allowed. Quantities already received are kept; what is still open on each line is cancelled, and only received goods remain to be invoiced.'
        : 'No more goods are expected on any line. Goods that still come can be received, and what is short does not go back to its purchase.',
      confirmLabel: 'Mark Delivery Completed',
      onConfirm: () => completeDeliveryMutation.mutateAsync(purchaseOrder.id),
    });
  };

  // Confirms and deletes the draft, returning to the list
  const handleDelete = () => {
    void confirm({
      title: `Delete "${poNumber}"?`,
      description: `"${poNumber}" and all its line items will be permanently removed.`,
      confirmLabel: 'Delete',
      variant: 'destructive',
      onConfirm: () => deleteMutation.mutateAsync(purchaseOrder.id, { onSuccess: () => navigate('..') }),
    });
  };

  const isOtherGroup = !purchaseOrder.isCallersGroup;
  const hasUnknownCosts = deliveryCosts !== undefined && deliveryCosts.missing.length > 0;

  const menuItems: MenuItem[] = [
    {
      type: 'item',
      id: 'print-pdf',
      label: downloadPdfMutation.isPending ? 'Generating...' : 'Print / PDF',
      icon: Printer,
      disabled: downloadPdfMutation.isPending,
      onClick: () => downloadPdfMutation.mutate(purchaseOrder.id),
    },
    {
      type: 'dialog',
      id: 'update-notes',
      label: 'Update Notes',
      icon: Pencil,
      permission: permissions.edit,
      hidden: receiveOnly,
      disabled: isInApproval,
      disabledTip: IN_APPROVAL_TIP,
      dialog: {
        title: 'Update Notes',
        description: 'Edit purchase order notes.',
        content: (close) => (
          <UpdateNotesDialog binding={binding} purchaseOrder={purchaseOrder} onSuccess={close} onCancel={close} />
        ),
      },
    },
    {
      type: 'dialog',
      id: 'update-tax-date',
      label: 'Change Tax Date',
      icon: CalendarClock,
      permission: permissions.edit,
      hidden: receiveOnly || !TAX_DATE_EDITABLE_STATUSES.includes(status),
      disabled: isPricingLocked,
      dialog: {
        title: 'Change Tax Date',
        description:
          'The date tax is determined on. Lines that follow the order move with it; lines with their own keep it.',
        content: (close) => (
          <UpdateTaxDateDialog binding={binding} purchaseOrder={purchaseOrder} onSuccess={close} onCancel={close} />
        ),
      },
    },
    {
      type: 'dialog',
      id: 'change-supplier',
      label: 'Change Supplier',
      icon: Truck,
      permission: permissions.edit,
      hidden: receiveOnly || status !== PurchaseOrderStatusValues.DRAFT,
      dialog: purchaseLock
        ? { title: 'Change Supplier', description: purchaseLock }
        : hasLines
          ? { title: 'Change Supplier', description: 'Remove all line items before changing the supplier.' }
          : {
              title: 'Change Supplier',
              description: 'Select a new supplier for this purchase order.',
              content: (close) => (
                <ChangeSupplierDialog
                  binding={binding}
                  purchaseOrder={purchaseOrder}
                  onSuccess={close}
                  onCancel={close}
                />
              ),
            },
    },
    {
      type: 'dialog',
      id: 'change-exchange-rate',
      label: 'Change Exchange Rate',
      icon: Wallet,
      permission: permissions.edit,
      hidden: receiveOnly || !isOpen || purchaseOrder.currencyCode === leCurrencyCode,
      disabled: isPricingLocked,
      dialog: purchaseLock
        ? { title: 'Change Exchange Rate', description: purchaseLock }
        : {
            title: 'Change Exchange Rate',
            description: `How much 1 ${purchaseOrder.currencyCode} is in ${leCurrencyCode}. Locks once a goods receipt is posted.`,
            content: (close) => (
              <ChangeExchangeRateDialog
                binding={binding}
                purchaseOrder={purchaseOrder}
                onSuccess={close}
                onCancel={close}
              />
            ),
          },
    },
    {
      type: 'dialog',
      id: 'change-conversion-rate',
      label: 'Change Conversion Rate',
      icon: Wallet,
      permission: permissions.edit,
      hidden: receiveOnly || !isOpen || Object.keys(purchaseOrder.conversionRates).length === 0,
      disabled: isPricingLocked,
      dialog: purchaseLock
        ? { title: 'Change Conversion Rate', description: purchaseLock }
        : {
            title: 'Change Conversion Rate',
            description:
              "Rate from one of the supplier's other currencies into the PO currency. Locks once a goods receipt is posted.",
            content: (close) => (
              <ChangeConversionRateDialog
                binding={binding}
                purchaseOrder={purchaseOrder}
                onSuccess={close}
                onCancel={close}
              />
            ),
          },
    },
    {
      type: 'dialog',
      id: 'send-email',
      label: 'Send Email',
      icon: Mail,
      permission: permissions.edit,
      hidden: receiveOnly || status === PurchaseOrderStatusValues.CANCELLED,
      disabled: !hasLines || status === PurchaseOrderStatusValues.PENDING_APPROVAL,
      disabledTip:
        status === PurchaseOrderStatusValues.PENDING_APPROVAL
          ? 'The purchase order is waiting for approval; email it once it is approved.'
          : 'Add line items before emailing the purchase order.',
      dialog: {
        title: 'Send Purchase Order Email',
        description: 'Send this purchase order to the supplier. Leave recipient empty to use supplier email.',
        content: (close) => (
          <SendEmailDialog binding={binding} purchaseOrder={purchaseOrder} onSuccess={close} onCancel={close} />
        ),
      },
    },
    {
      type: 'item',
      id: 'complete-delivery',
      label: 'Mark Delivery Completed',
      icon: PackageX,
      permission: permissions.edit,
      hidden: status !== PurchaseOrderStatusValues.CONFIRMED,
      disabled: completeDeliveryMutation.isPending || purchaseOrder.receiptStatus === 'RECEIVED',
      disabledTip: 'Every line of the order is delivered',
      onClick: handleCompleteDelivery,
    },
    {
      type: 'item',
      id: 'cancel-order',
      label: 'Cancel Order',
      icon: Ban,
      variant: 'destructive',
      permission: permissions.edit,
      hidden: receiveOnly || !CANCELLABLE_STATUSES.includes(status),
      disabled: purchaseOrder.receiptStatus !== 'NOT_RECEIVED',
      onClick: handleCancelOrder,
    },
    {
      type: 'item',
      id: 'delete-draft',
      label: 'Delete Draft',
      icon: Trash2,
      variant: 'destructive',
      permission: permissions.delete,
      hidden: receiveOnly || status !== PurchaseOrderStatusValues.DRAFT,
      disabled: deleteMutation.isPending || !!purchaseLock,
      onClick: handleDelete,
    },
  ];

  return (
    <div className="flex items-center gap-2">
      <DropdownMenu
        trigger={{
          children: (
            <Button size="sm" variant="outline" endAdornment={<MoreVertical className="size-4" />}>
              Actions
            </Button>
          ),
        }}
        items={isOtherGroup ? menuItems.map(lockForOtherGroup) : menuItems}
        align="end"
      />
      {!receiveOnly && status === PurchaseOrderStatusValues.PENDING_APPROVAL && (
        <>
          <Button
            size="sm"
            variant="outline"
            permission={permissions.approve}
            startAdornment={<XCircle className="size-4" />}
            onClick={rejectDialog.open}
            disabled={isOtherGroup || !purchaseOrder.canReject}
            disabledTip={
              isOtherGroup ? OTHER_GROUP_ORDER_TIP : "Only the supplier's approvers at this site can reject it."
            }
          >
            Reject
          </Button>
          <Button
            size="sm"
            permission={permissions.approve}
            startAdornment={<CheckCircle2 className="size-4" />}
            onClick={handleApprove}
            isLoading={approveMutation.isPending}
            disabled={isOtherGroup || !purchaseOrder.canApprove}
            disabledTip={
              isOtherGroup
                ? OTHER_GROUP_ORDER_TIP
                : purchaseOrder.canReject
                  ? 'You asked to send it, so another approver has to approve it.'
                  : "Only the supplier's approvers at this site can approve it."
            }
          >
            Approve
          </Button>
        </>
      )}
      {!receiveOnly && status === PurchaseOrderStatusValues.APPROVED && (
        <Button
          size="sm"
          variant="outline"
          permission={permissions.edit}
          startAdornment={<RotateCcw className="size-4" />}
          onClick={handleBackToDraft}
          isLoading={backToDraftMutation.isPending}
          disabled={isOtherGroup}
          disabledTip={OTHER_GROUP_ORDER_TIP}
        >
          Back to Draft
        </Button>
      )}
      {!receiveOnly && SENDABLE_STATUSES.includes(status) && (
        <Button
          size="sm"
          permission={permissions.edit}
          startAdornment={<Send className="size-4" />}
          onClick={handleSend}
          isLoading={sendMutation.isPending}
          disabled={isOtherGroup || !hasLines || hasUnknownCosts}
          disabledTip={
            isOtherGroup
              ? OTHER_GROUP_ORDER_TIP
              : hasLines
                ? "Some delivery costs can't be worked out yet. See the Delivery Costs tab."
                : 'Add line items before sending the purchase order.'
          }
        >
          {isInternal ? 'Confirm' : 'Send'}
        </Button>
      )}
      {nextAction && !receiveOnly && (
        <Button
          size="sm"
          permission={permissions.edit}
          startAdornment={<CheckCircle2 className="size-4" />}
          onClick={() => handleStatusChange(nextAction.status, nextAction.label)}
          isLoading={updateStatusMutation.isPending}
          disabled={isOtherGroup || (confirmsOrder && hasUnknownCosts)}
          disabledTip={
            isOtherGroup
              ? OTHER_GROUP_ORDER_TIP
              : "Some delivery costs can't be worked out yet. See the Delivery Costs tab."
          }
        >
          {nextAction.label}
        </Button>
      )}
      <Dialog
        handle={rejectDialog}
        icon={XCircle}
        iconVariant="destructive"
        title={`Reject "${poNumber}"?`}
        description="The purchase order goes back to draft with your reason, so it can be changed and sent again."
        content={(close) => (
          <RejectPurchaseOrderDialog
            binding={binding}
            purchaseOrder={purchaseOrder}
            onSuccess={close}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
