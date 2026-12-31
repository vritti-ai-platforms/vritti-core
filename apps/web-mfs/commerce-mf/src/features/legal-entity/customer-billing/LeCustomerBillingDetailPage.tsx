import { LE_CUSTOMER_BILLING } from '@vritti/commerce-permissions/customer-billing';
import { Button } from '@vritti/quantum-ui/Button';
import { Dialog } from '@vritti/quantum-ui/Dialog';
import { useDialog, useSlugParams } from '@vritti/quantum-ui/hooks';
import { HandCoins, ShieldCheck } from 'lucide-react';
import type { CustomerBillingBinding } from '@/components/customer-billing/bindings';
import { CustomerBillingDetail } from '@/components/customer-billing/CustomerBillingDetail';
import { useDownloadLeCustomerBillingPdf, useLeCustomerBilling } from '@/hooks/legal-entity/customer-billing';
import { CustomerBillingPaymentStatusValues } from '@/schemas/customer-billing';
import { EInvoiceDialog } from './forms/EInvoiceDialog';
import { RecordSettlementDialog } from './forms/RecordSettlementDialog';

const LE_BINDING: CustomerBillingBinding = {
  viewPermission: LE_CUSTOMER_BILLING.view,
  settlementsViewPermission: LE_CUSTOMER_BILLING.settlements.view,
  tableSlugPrefix: 'commerce-le',
  useDownloadPdf: useDownloadLeCustomerBillingPdf,
};

// `…/customer-billing/:invoiceSlug` at a legal entity — an invoice or credit note it raised or another of our companies
// raised to it; on its own, the e-invoice reference is entered, and what the buying company paid is recorded
export const LeCustomerBillingDetailPage = () => {
  const { id } = useSlugParams('invoiceSlug');
  const { data: invoice } = useLeCustomerBilling(id);
  const settlementDialog = useDialog();
  const eInvoiceDialog = useDialog();
  const { payment } = invoice;

  return (
    <>
      <CustomerBillingDetail
        binding={LE_BINDING}
        invoice={invoice}
        actions={
          invoice.issuedHere && (
            <>
              {invoice.eInvoiceRequired && (
                <Button
                  size="sm"
                  variant="outline"
                  permission={LE_CUSTOMER_BILLING.eInvoice.edit}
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
                  permission={LE_CUSTOMER_BILLING.settlements.add}
                  startAdornment={<HandCoins className="size-4" />}
                  disabled={payment.status === CustomerBillingPaymentStatusValues.PAID}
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
