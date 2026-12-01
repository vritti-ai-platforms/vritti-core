import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { FileText, ReceiptText, Truck } from 'lucide-react';
import type React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { workspaceBase } from '@/utils/workspace';
import type { ReceivingBinding } from './bindings';
import { newDirectReceiptPath } from './documentPaths';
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
  const { pathname } = useLocation();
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
      <Button
        size="sm"
        variant="outline"
        permission={permissions.receive}
        startAdornment={<Truck className="size-4" />}
        onClick={() => navigate(newDirectReceiptPath(workspaceBase(pathname), {}))}
      >
        Direct Receipt
      </Button>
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
              navigate(`${workspaceBase(pathname)}/${binding.invoicePath(invoice)}`);
            }}
            onCancel={close}
          />
        )}
      />
    </div>
  );
};
