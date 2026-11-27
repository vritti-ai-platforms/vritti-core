import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useConfirm, useDialog } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Ban, FileDown, Mail, Pencil, ReceiptText, Send } from 'lucide-react';
import type React from 'react';
import { useCallback } from 'react';
import {
  type SupplierBilling,
  SupplierBillingSourceValues,
  SupplierBillingStatusValues,
} from '@/schemas/supplier-billing';
import type { SupplierBillingBinding, SupplierBillingRemovalBinding } from './bindings';
import { EditSupplierBillingDialog } from './forms/EditSupplierBillingDialog';
import { SendSupplierBillingEmailDialog } from './forms/SendSupplierBillingEmailDialog';

interface SupplierBillingHeaderActionsProps {
  binding: SupplierBillingBinding;
  invoice: SupplierBilling;
}

// Opens a downloaded PDF in a new tab, releasing it once the tab has had time to load it
function openPdf(pdf: Blob) {
  const url = URL.createObjectURL(pdf);
  window.open(url, '_blank', 'noopener,noreferrer');
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

// Edits the header, prints and sends a posted self-invoice to its supplier, cancels the invoice where the workspace may,
// and posts a draft — the primary action, rightmost
export const SupplierBillingHeaderActions: React.FC<SupplierBillingHeaderActionsProps> = ({ binding, invoice }) => {
  const editDialog = useDialog();
  const sendDialog = useDialog();
  const confirm = useConfirm();
  const postMutation = binding.usePostInvoice();
  const downloadPdfMutation = binding.useDownloadPdf({ onSuccess: openPdf });
  const isPostedSelfInvoice =
    invoice.source === SupplierBillingSourceValues.SELF_INVOICED &&
    invoice.status === SupplierBillingStatusValues.POSTED;

  const handlePost = useCallback(async () => {
    const confirmed = await confirm({
      title: `Post invoice "${invoice.documentNumber}"?`,
      description:
        'Its lines set the final cost of the stock they cover and spread its charges over it: stock on hand is ' +
        'revalued, the difference on stock already used is recorded as a variance, and the orders it covers move.',
      confirmLabel: 'Post Invoice',
      ...(invoice.openHoldCount > 0 && {
        alert: {
          type: 'warning' as const,
          text: `${pluralize('open hold', invoice.openHoldCount, true)} — the invoice posts, but cannot be paid until they are released or resolved.`,
        },
      }),
    });
    if (confirmed) postMutation.mutate(invoice);
  }, [confirm, postMutation, invoice]);

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        permission={binding.permissions.edit}
        startAdornment={<Pencil className="size-4" />}
        onClick={editDialog.open}
        disabled={!invoice.canEdit}
        disabledTip="A cancelled invoice cannot be changed"
      >
        Edit
      </Button>
      {isPostedSelfInvoice && (
        <>
          <Button
            variant="outline"
            size="sm"
            permission={binding.permissions.view}
            startAdornment={<FileDown className="size-4" />}
            onClick={() => downloadPdfMutation.mutate(invoice)}
            isLoading={downloadPdfMutation.isPending}
          >
            Print / PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            permission={binding.permissions.edit}
            startAdornment={<Mail className="size-4" />}
            onClick={sendDialog.open}
          >
            Send to Supplier
          </Button>
        </>
      )}
      {binding.removal && invoice.status !== SupplierBillingStatusValues.CANCELLED && (
        <CancelInvoiceAction removal={binding.removal} invoice={invoice} />
      )}
      {invoice.status === SupplierBillingStatusValues.DRAFT && (
        <Button
          size="sm"
          permission={binding.permissions.edit}
          startAdornment={<Send className="size-4" />}
          onClick={handlePost}
          isLoading={postMutation.isPending}
          disabled={!invoice.canPost}
          disabledTip="Add the receipts and charges it covers before posting"
        >
          Post Invoice
        </Button>
      )}
      <Dialog
        handle={editDialog}
        icon={ReceiptText}
        title="Edit Invoice"
        description={
          invoice.status === SupplierBillingStatusValues.POSTED
            ? 'Update the invoice header. The stock it invoiced is re-costed at the new rate, and its holds are rechecked.'
            : 'Update the invoice header; its holds are rechecked.'
        }
        content={(close) => (
          <EditSupplierBillingDialog binding={binding} invoice={invoice} onSuccess={close} onCancel={close} />
        )}
      />
      <Dialog
        handle={sendDialog}
        icon={Mail}
        title="Send to Supplier"
        description={`Email self-invoice ${invoice.documentNumber} with its PDF so the supplier knows what it will be paid.`}
        content={(close) => (
          <SendSupplierBillingEmailDialog binding={binding} invoice={invoice} onSuccess={close} onCancel={close} />
        )}
      />
    </div>
  );
};

interface CancelInvoiceActionProps {
  removal: SupplierBillingRemovalBinding;
  invoice: SupplierBilling;
}

// Cancels the invoice; a posted one has its costing reversed
const CancelInvoiceAction: React.FC<CancelInvoiceActionProps> = ({ removal, invoice }) => {
  const confirm = useConfirm();
  const cancelMutation = removal.useCancelInvoice();

  const handleCancel = useCallback(async () => {
    const confirmed = await confirm({
      title: `Cancel invoice "${invoice.documentNumber}"?`,
      description:
        invoice.status === SupplierBillingStatusValues.POSTED
          ? `Its costing is reversed: the stock it invoiced goes back to its provisional cost from the order, and the orders it invoiced are open to invoice again. The invoice is kept as cancelled.${invoice.source === SupplierBillingSourceValues.SELF_INVOICED ? ' A new self-invoice is drafted from its receipts.' : ''}`
          : 'The draft is kept as cancelled and no longer counts against the order.',
      confirmLabel: 'Cancel Invoice',
      cancelLabel: 'Keep Invoice',
      variant: 'destructive',
    });
    if (confirmed) cancelMutation.mutate(invoice);
  }, [confirm, cancelMutation, invoice]);

  return (
    <Button
      variant="destructive"
      size="sm"
      permission={removal.permissions.cancel}
      startAdornment={<Ban className="size-4" />}
      onClick={handleCancel}
      isLoading={cancelMutation.isPending}
      disabled={!invoice.canCancel}
      disabledTip="A self-invoice draft is the only bill of its receipts — correct its lines and post it"
    >
      Cancel Invoice
    </Button>
  );
};
