import { useFeaturePaths } from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { type DialogHandle, useDialogLink } from '@vritti/quantum-ui/hooks';
import { usePermission } from '@vritti/quantum-ui/PermissionGate';
import { Plus, ReceiptText } from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import type { SupplierBillingCreateBinding } from './bindings';
import { CreateSupplierBillingDialog } from './forms/CreateSupplierBillingDialog';

// The flag of a dialogLink() that opens an invoices list's Add Invoice, prefilled with a supplier and site
export const NEW_INVOICE_LINK = 'newInvoice';

interface AddSupplierBillingButtonProps {
  binding: Pick<SupplierBillingCreateBinding, 'permissions'>;
  handle: DialogHandle;
}

// Opens the Add Invoice dialog of its list
export const AddSupplierBillingButton: React.FC<AddSupplierBillingButtonProps> = ({ binding, handle }) => (
  <Button
    shortcut="n"
    size="sm"
    permission={binding.permissions.add}
    startAdornment={<Plus className="size-4" />}
    onClick={handle.open}
  >
    Add Invoice
  </Button>
);

interface AddSupplierBillingDialogProps {
  binding: SupplierBillingCreateBinding;
  handle: DialogHandle;
  supplierId?: string;
}

// Starts a draft invoice and opens it, so its lines can be entered next; a link carrying the new-invoice params (from a
// purchase order) opens it straight away with its supplier and site
export const AddSupplierBillingDialog: React.FC<AddSupplierBillingDialogProps> = ({ binding, handle, supplierId }) => {
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const { available } = usePermission(binding.permissions.add);
  const { prefill } = useDialogLink(handle, NEW_INVOICE_LINK, { keys: ['supplierId', 'siteId'], enabled: available });

  return (
    <Dialog
      handle={handle}
      icon={ReceiptText}
      title="Add Invoice"
      className="max-w-2xl"
      description="Starts a draft for the supplier's invoice. Enter the receipts and charges it covers next, then post it."
      content={(close) => (
        <CreateSupplierBillingDialog
          binding={binding}
          supplierId={supplierId}
          prefill={prefill}
          onSuccess={(created) => {
            close();
            const invoicePath = binding.invoicePath(featurePaths, created);
            if (invoicePath) navigate(invoicePath);
          }}
          onCancel={close}
        />
      )}
    />
  );
};
