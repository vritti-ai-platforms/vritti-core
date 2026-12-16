import { LE_SALES_INVOICES } from '@vritti/commerce-permissions/sales-invoices';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useSlugParams } from '@vritti/quantum-ui/hooks';
import { HandCoins, ShieldCheck } from 'lucide-react';
import type { SalesInvoiceBinding } from '@/components/sales-invoices/bindings';
import { SalesInvoiceDetail } from '@/components/sales-invoices/SalesInvoiceDetail';
import { useDownloadLeSalesInvoicePdf, useLeSalesInvoice } from '@/hooks/legal-entity/sales-invoices';
import { SalesInvoicePaymentStatusValues } from '@/schemas/sales-invoices';
import { EInvoiceDialog } from './forms/EInvoiceDialog';
import { RecordSettlementDialog } from './forms/RecordSettlementDialog';

const LE_BINDING: SalesInvoiceBinding = {
  viewPermission: LE_SALES_INVOICES.view,
  settlementsViewPermission: LE_SALES_INVOICES.settlements.view,
  tableSlugPrefix: 'commerce-le',
  useDownloadPdf: useDownloadLeSalesInvoicePdf,
};

// `…/sales-invoices/:invoiceSlug` at a legal entity — an invoice or credit note it raised or another of our companies
// raised to it; on its own, the e-invoice reference is entered, and what the buying company paid is recorded
export const LeSalesInvoiceDetailPage = () => {
  const { id } = useSlugParams('invoiceSlug');
  const { data: invoice } = useLeSalesInvoice(id);
  const settlementDialog = useDialog();
  const eInvoiceDialog = useDialog();
  const { payment } = invoice;

  return (
    <>
      <SalesInvoiceDetail
        binding={LE_BINDING}
        invoice={invoice}
        actions={
          invoice.issuedHere && (
            <>
              {invoice.eInvoiceRequired && (
                <Button
                  size="sm"
                  variant="outline"
                  permission={LE_SALES_INVOICES.edit}
                  startAdornment={<ShieldCheck className="size-4" />}
                  onClick={eInvoiceDialog.open}
                >
                  {invoice.eInvoiceReference === null ? 'Enter E-Invoice Reference' : 'Edit E-Invoice Reference'}
                </Button>
              )}
              {payment && (
                <Button
                  size="sm"
                  variant="outline"
                  permission={LE_SALES_INVOICES.settlements.add}
                  startAdornment={<HandCoins className="size-4" />}
                  disabled={payment.status === SalesInvoicePaymentStatusValues.PAID}
                  disabledTip="Nothing is outstanding on this invoice."
                  onClick={settlementDialog.open}
                >
                  Record Settlement
                </Button>
              )}
            </>
          )
        }
      />
      {payment && (
        <Dialog
          handle={settlementDialog}
          icon={HandCoins}
          title="Record Settlement"
          description={`What ${invoice.buyerLegalName} paid against ${invoice.invoiceNumber}. It is recorded on both companies' books.`}
          content={(close) => (
            <RecordSettlementDialog invoice={invoice} payment={payment} onSuccess={close} onCancel={close} />
          )}
        />
      )}
      <Dialog
        handle={eInvoiceDialog}
        icon={ShieldCheck}
        title="E-Invoice Reference"
        description={`What the tax authority's e-invoice system gave ${invoice.invoiceNumber}.`}
        content={(close) => <EInvoiceDialog invoice={invoice} onSuccess={close} onCancel={close} />}
      />
    </>
  );
};
