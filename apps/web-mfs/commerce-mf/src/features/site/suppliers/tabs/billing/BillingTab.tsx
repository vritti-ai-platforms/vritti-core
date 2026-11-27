import { useDialog } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import { AddSupplierBillingButton, AddSupplierBillingDialog } from '@/components/supplier-billing/AddSupplierBilling';
import { SupplierBillingTable } from '@/components/supplier-billing/SupplierBillingTable';
import { SITE_SUPPLIER_BILLING_TABLE_KEY, useSupplierBillingTable } from '@/hooks/site/supplier-billing';
import { billingBinding } from '../../billingBinding';

interface InvoicesTabProps {
  supplierId: string;
}

// The supplier's invoices at the session site, on the supplier's page
export const BillingTab: React.FC<InvoicesTabProps> = ({ supplierId }) => {
  const supplierBillingTableQuery = useSupplierBillingTable(supplierId);
  const addDialog = useDialog();

  return (
    <>
      <SupplierBillingTable
        binding={billingBinding}
        mode="tab"
        query={supplierBillingTableQuery}
        slug={`commerce-site-supplier-${supplierId}-invoices`}
        queryKey={SITE_SUPPLIER_BILLING_TABLE_KEY(supplierId)}
        supplierId={supplierId}
        addAction={<AddSupplierBillingButton binding={billingBinding} handle={addDialog} />}
        emptyDescription="Record the supplier's invoice, then invoice this site's receipts and charges on it."
      />
      <AddSupplierBillingDialog binding={billingBinding} handle={addDialog} supplierId={supplierId} />
    </>
  );
};
