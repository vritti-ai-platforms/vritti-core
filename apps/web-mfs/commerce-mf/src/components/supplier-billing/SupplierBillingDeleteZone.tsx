import { DangerZone } from '@vritti/quantum-ui/DangerZone';
import type React from 'react';
import { useNavigate } from 'react-router-dom';
import type { SupplierBilling } from '@/schemas/supplier-billing';
import type { SupplierBillingRemovalBinding } from './bindings';

interface SupplierBillingDeleteZoneProps {
  removal: SupplierBillingRemovalBinding;
  invoice: SupplierBilling;
  listPath: string;
}

// Deletes a draft invoice with its lines, then returns to the invoices list
export const SupplierBillingDeleteZone: React.FC<SupplierBillingDeleteZoneProps> = ({ removal, invoice, listPath }) => {
  const navigate = useNavigate();
  const deleteMutation = removal.useDeleteInvoice({ onSuccess: () => navigate(listPath, { relative: 'path' }) });

  return (
    <DangerZone
      title="Delete this invoice"
      description={
        invoice.canDelete
          ? 'Deletes the draft and its lines. A posted invoice is cancelled instead.'
          : 'A self-invoice draft is the only bill of its receipts, so it is kept: correct its lines and post it.'
      }
      buttonText="Delete Invoice"
      permission={removal.permissions.delete}
      confirm={{
        title: `Delete invoice "${invoice.documentNumber}"?`,
        description: 'The draft and its lines are permanently deleted. This action cannot be undone.',
        confirmLabel: 'Delete',
        variant: 'destructive',
      }}
      onClick={() => deleteMutation.mutateAsync(invoice)}
      isLoading={deleteMutation.isPending}
      disabled={!invoice.canDelete || deleteMutation.isPending}
    />
  );
};
