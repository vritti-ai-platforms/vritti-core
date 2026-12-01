import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog } from '@vritti/quantum-ui/hooks';
import { FileText, Plus } from 'lucide-react';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import type { SupplierQuotationAuthoring } from '@/components/suppliers/bindings';
import type { QuotationPath } from '@/components/suppliers/types';
import { SupplierQuotationDialog } from './forms/SupplierQuotationDialog';

interface QuotationListActionProps {
  authoring: SupplierQuotationAuthoring;
  supplierId: string;
  quotationPath: QuotationPath;
}

// Starts a draft quotation in one of the supplier's currencies and opens it
export const QuotationListAction: React.FC<QuotationListActionProps> = ({ authoring, supplierId, quotationPath }) => {
  const navigate = useNavigate();
  const addDialog = useDialog();
  const { currencyCode, currencyCodes } = authoring.useCurrencies(supplierId);

  return (
    <>
      <Button
        size="sm"
        permission={authoring.permissions.add}
        startAdornment={<Plus className="size-4" />}
        onClick={addDialog.open}
      >
        Add Quotation
      </Button>
      <Dialog
        handle={addDialog}
        icon={FileText}
        title="Add Quotation"
        description="Starts a draft. Add its lines next, then post it to the purchasing organization or some of its sites to make them their prices."
        content={(close) => (
          <SupplierQuotationDialog
            authoring={authoring}
            supplierId={supplierId}
            currencyCode={currencyCode}
            currencyCodes={currencyCodes}
            onSuccess={(created) => {
              close();
              if (created) navigate(quotationPath(created), { relative: 'path' });
            }}
            onCancel={close}
          />
        )}
      />
    </>
  );
};
