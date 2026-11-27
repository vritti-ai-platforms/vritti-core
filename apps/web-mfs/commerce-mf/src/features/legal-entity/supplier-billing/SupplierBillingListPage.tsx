import { useDialog } from '@vritti/quantum-ui/hooks';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { AddSupplierBillingButton, AddSupplierBillingDialog } from '@/components/supplier-billing/AddSupplierBilling';
import { SupplierBillingTable } from '@/components/supplier-billing/SupplierBillingTable';
import { LE_SUPPLIER_BILLING_TABLE_KEY, useSupplierBillingTable } from '@/hooks/legal-entity/supplier-billing';
import { SiteFilter } from '@/selectors/site';
import { binding } from './binding';

// The supplier invoices of the legal entity's sites — every site until some are picked in the context bar
export const SupplierBillingListPage = () => {
  const supplierBillingTableQuery = useSupplierBillingTable();
  const addDialog = useDialog();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Supplier Billing"
        description="What suppliers bill us for received goods and landed charges, and its corrections, held for payment until it matches the orders"
      />
      <SupplierBillingTable
        binding={binding}
        mode="page"
        query={supplierBillingTableQuery}
        slug="commerce-le-supplier-billing"
        queryKey={LE_SUPPLIER_BILLING_TABLE_KEY}
        contextBar={<SiteFilter name="sites" label="Sites" placeholder="All sites" mode="context" multiple />}
        addAction={<AddSupplierBillingButton binding={binding} handle={addDialog} />}
        emptyDescription="Record a supplier's invoice, then invoice the receipts and charges it covers."
      />
      <AddSupplierBillingDialog binding={binding} handle={addDialog} />
    </div>
  );
};
