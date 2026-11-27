import { useSlugParams } from '@vritti/quantum-ui/hooks';
import { SupplierBillingDetail } from '@/components/supplier-billing/SupplierBillingDetail';
import { useSupplierBilling } from '@/hooks/legal-entity/supplier-billing';
import { binding } from './binding';

// `/supplier-billing/<number~id>` — one of the legal entity's supplier invoices
export const SupplierBillingDetailPage = () => {
  const { id } = useSlugParams('invoiceSlug');
  const { data: invoice } = useSupplierBilling(id);
  return <SupplierBillingDetail binding={binding} invoice={invoice} />;
};
