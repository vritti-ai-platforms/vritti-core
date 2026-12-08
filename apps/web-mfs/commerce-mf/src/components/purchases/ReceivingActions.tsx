import { useFeaturePaths } from '@vritti/platform-ui';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { FileText, ReceiptText, Truck } from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import { newDirectReceiptPath } from '@/utils/featurePaths';
import type { ReceivingBinding } from './bindings';
import { CreatePurchaseSupplierBillingDialog } from './forms/CreatePurchaseSupplierBillingDialog';
import { receiveWithInvoiceSearch } from './receive-with-invoices/receiveWithInvoiceSearch';

interface ReceivingActionsProps {
  binding: ReceivingBinding;
}

// At the site: a supplier invoice for what a supplier's purchases have received, a direct receipt of goods delivered
// against released items, or a Receive with Invoice for an invoice that comes with the goods
export const ReceivingActions: React.FC<ReceivingActionsProps> = ({ binding }) => {
  const { permissions } = binding;
  const navigate = useNavigate();
  const featurePaths = useFeaturePaths();
  const directReceiptPath = newDirectReceiptPath(featurePaths, {});
  const supplierBillingDialog = useDialog();

  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        permission={permissions.invoice}
        startAdornment={<FileText className="size-4" />}
        onClick={supplierBillingDialog.open}
      >
        Create Supplier Invoice
      </Button>
      {directReceiptPath && (
        <Button
          size="sm"
          variant="outline"
          permission={permissions.receive}
          startAdornment={<Truck className="size-4" />}
          onClick={() => navigate(directReceiptPath)}
        >
          Direct Receipt
        </Button>
      )}
      <Button
        size="sm"
        variant="outline"
        permission={permissions.receive}
        startAdornment={<ReceiptText className="size-4" />}
        onClick={() => navigate(`receive-with-invoices/new${receiveWithInvoiceSearch({})}`)}
      >
        Receive with Invoice
      </Button>
      <Dialog
        handle={supplierBillingDialog}
        icon={FileText}
        title="Create Supplier Invoice"
        description="Drafts the supplier's invoice from what its purchases have received; it is checked and posted in its invoices."
        className="max-w-2xl"
        content={(close) => (
          <CreatePurchaseSupplierBillingDialog
            binding={binding}
            onSuccess={(invoice) => {
              close();
              const invoicePath = binding.invoicePath(featurePaths, invoice);
              if (invoicePath) navigate(invoicePath);
            }}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
