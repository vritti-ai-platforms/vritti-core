import { useSlugParams } from '@vritti/quantum-ui/hooks';
import { SupplierBillingDetail } from '@/components/supplier-billing/SupplierBillingDetail';
import { useSupplierBilling } from '@/hooks/site/supplier-billing';
import { billingBinding } from '../../billingBinding';

// `…/suppliers/<supplier>/billing/<number~id>` — one of the supplier's invoices at the session site
export const SupplierBillingPage = () => {
  const { supplierSlug, invoiceSlug } = useSlugParams('supplierSlug', 'invoiceSlug');
  const { data: invoice } = useSupplierBilling(supplierSlug.id, invoiceSlug.id);
  return <SupplierBillingDetail binding={billingBinding} invoice={invoice} />;
};
