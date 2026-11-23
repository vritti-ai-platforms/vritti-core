import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@vritti/quantum-ui/Button';
import { setTableContext } from '@vritti/quantum-ui/DataTable';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { filter } from '@vritti/quantum-ui/filter';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { FileText, ListChecks, ReceiptText, Truck } from 'lucide-react';
import type React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { workspaceBase } from '@/utils/workspace';
import type { PurchasesBinding } from './bindings';
import { newDirectReceiptPath, purchasesPath } from './documentPaths';
import { CreatePurchaseSupplierInvoiceDialog } from './forms/CreatePurchaseSupplierInvoiceDialog';
import { receiveWithInvoiceSearch } from './receive-with-invoices/receiveWithInvoiceSearch';

interface PurchasesListActionsProps {
  binding: PurchasesBinding;
  // The site picked in the list's context, where the session has no site
  siteId?: string;
  needsSite: boolean;
}

// Opens the Purchase Items list across Open purchases (at the legal entity, at the site picked in the list), creates a
// supplier invoice for what a supplier's purchases at the site have received, or opens a direct receipt of goods
// delivered against released items, or a Receive with Invoice for an invoice that comes with the goods
export const PurchasesListActions: React.FC<PurchasesListActionsProps> = ({ binding, siteId, needsSite }) => {
  const { permissions } = binding;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const supplierInvoiceDialog = useDialog();

  // Opens the item list, narrowed to the site picked here when there is one
  async function openItemList() {
    if (siteId) {
      await setTableContext(binding.itemList.tableSlug, [filter('siteId').equals(siteId)]);
      queryClient.removeQueries({ queryKey: binding.itemList.tableKey });
    }
    navigate(`${purchasesPath(workspaceBase(pathname))}/items`);
  }

  return (
    <div className="flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        permission={permissions.view}
        startAdornment={<ListChecks className="size-4" />}
        onClick={openItemList}
      >
        Item List
      </Button>
      <Button
        size="sm"
        variant="outline"
        permission={permissions.invoice}
        startAdornment={<FileText className="size-4" />}
        onClick={supplierInvoiceDialog.open}
        disabled={needsSite}
        disabledTip="Pick the site to invoice at first."
      >
        Create Supplier Invoice
      </Button>
      <Button
        size="sm"
        variant="outline"
        permission={permissions.receive}
        startAdornment={<Truck className="size-4" />}
        onClick={() => navigate(newDirectReceiptPath(workspaceBase(pathname), { siteId }))}
        disabled={needsSite}
        disabledTip="Pick the site the goods arrive at first."
      >
        Direct Receipt
      </Button>
      <Button
        size="sm"
        variant="outline"
        permission={permissions.receive}
        startAdornment={<ReceiptText className="size-4" />}
        onClick={() => navigate(`receive-with-invoices/new${receiveWithInvoiceSearch({ siteId })}`)}
        disabled={needsSite}
        disabledTip="Pick the site the goods arrive at first."
      >
        Receive with Invoice
      </Button>
      <Dialog
        handle={supplierInvoiceDialog}
        icon={FileText}
        title="Create Supplier Invoice"
        description="Drafts the supplier's invoice from what its purchases have received; it is checked and posted in its invoices."
        className="max-w-2xl"
        content={(close) => (
          <CreatePurchaseSupplierInvoiceDialog
            binding={binding}
            siteId={siteId}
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
