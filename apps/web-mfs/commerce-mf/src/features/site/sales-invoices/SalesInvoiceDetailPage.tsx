import { SITE_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
import { useSlugParams } from '@vritti/quantum-ui/hooks';
import type { SalesInvoiceBinding } from '@/components/sales-invoices/bindings';
import { SalesInvoiceDetail } from '@/components/sales-invoices/SalesInvoiceDetail';
import { useDownloadSalesInvoicePdf, useSalesInvoice } from '@/hooks/site/sales-invoices';
import { SalesInvoiceSourceTypeValues } from '@/schemas/sales-invoices';
import { SalesInvoiceSourceLink } from './components/SalesInvoiceSourceLink';

const SITE_BINDING: SalesInvoiceBinding = {
  viewPermission: SITE_SALES_INVOICES.view,
  settlementsViewPermission: null,
  tableSlugPrefix: 'commerce-site',
  useDownloadPdf: useDownloadSalesInvoicePdf,
};

// `…/sales-invoices/:invoiceSlug` at a site — an invoice or credit note the site issued or received; an invoice raised on
// an issue opens the transfer it was raised on
export const SalesInvoiceDetailPage = () => {
  const { id } = useSlugParams('invoiceSlug');
  const { data: invoice } = useSalesInvoice(id);
  return (
    <SalesInvoiceDetail
      binding={SITE_BINDING}
      invoice={invoice}
      actions={
        invoice.sourceType === SalesInvoiceSourceTypeValues.STOCK_TRANSFER_ISSUE && (
          <SalesInvoiceSourceLink issueId={invoice.sourceId} />
        )
      }
    />
  );
};
