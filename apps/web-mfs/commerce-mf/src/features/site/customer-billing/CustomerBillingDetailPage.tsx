import { SITE_CUSTOMER_BILLING } from '@vritti/commerce-permissions/customer-billing';
import { useSlugParams } from '@vritti/quantum-ui/hooks';
import type { CustomerBillingBinding } from '@/components/customer-billing/bindings';
import { CustomerBillingDetail } from '@/components/customer-billing/CustomerBillingDetail';
import { useCustomerBilling, useDownloadCustomerBillingPdf } from '@/hooks/site/customer-billing';

const SITE_BINDING: CustomerBillingBinding = {
  viewPermission: SITE_CUSTOMER_BILLING.view,
  settlementsViewPermission: null,
  tableSlugPrefix: 'commerce-site',
  useDownloadPdf: useDownloadCustomerBillingPdf,
};

// `…/customer-billing/:invoiceSlug` at a site — an invoice or credit note the site issued or received
export const CustomerBillingDetailPage = () => {
  const { id } = useSlugParams('invoiceSlug');
  const { data: invoice } = useCustomerBilling(id);
  return <CustomerBillingDetail binding={SITE_BINDING} invoice={invoice} />;
};
