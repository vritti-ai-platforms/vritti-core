import { useFeaturePaths } from '@vritti/platform-ui';
import { Badge } from '@vritti/quantum-ui/Badge';
import { PageHeader } from '@vritti/quantum-ui/PageHeader';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import { Tabs } from '@vritti/quantum-ui/Tabs';
import type React from 'react';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { PartOfPurchaseChips } from '@/components/purchases/PartOfPurchaseChips';
import {
  SUPPLIER_BILLING_DOCUMENT_TYPE_LABELS,
  type SupplierBillingDetail as SupplierBillingDetailData,
  SupplierBillingSourceValues,
  SupplierBillingStatusValues,
} from '@/schemas/supplier-billing';
import { receiveWithInvoicePath } from '@/utils/featurePaths';
import type { SupplierBillingBinding } from './bindings';
import { SupplierBillingDeleteZone } from './SupplierBillingDeleteZone';
import { SupplierBillingHeaderActions } from './SupplierBillingHeaderActions';
import { SupplierBillingHoldsAlert } from './SupplierBillingHoldsAlert';
import { SupplierBillingHoldsTable } from './SupplierBillingHoldsTable';
import { SupplierBillingLinesTable } from './SupplierBillingLinesTable';
import { SupplierBillingOverview } from './SupplierBillingOverview';
import { SupplierBillingPaymentStatusBadge } from './SupplierBillingPaymentStatusBadge';
import { SupplierBillingStatusBadge } from './SupplierBillingStatusBadge';

interface SupplierBillingDetailProps {
  binding: SupplierBillingBinding;
  invoice: SupplierBillingDetailData;
}

// A supplier invoice: its header, the receipts and charges it covers and the holds on its payment; drafts are posted
// here, holds released, and where the workspace may, invoices are cancelled and drafts deleted. A Receive with Invoice's draft
// opens on its Receive with Invoice screen instead
export const SupplierBillingDetail: React.FC<SupplierBillingDetailProps> = ({ binding, invoice }) => {
  const [activeTab, setActiveTab] = useState('overview');
  const featurePaths = useFeaturePaths();
  const isPosted = invoice.status === 'POSTED';
  const { data: counts, isLoading: countsLoading } = binding.useSupplierBillingCounts(invoice);

  // A Receive with Invoice's draft is entered on its Receive with Invoice screen, never in the invoice editor
  const receiveWithInvoiceDraftPath =
    invoice.isReceiveWithInvoice && invoice.status === 'DRAFT'
      ? receiveWithInvoicePath(featurePaths, invoice)
      : undefined;
  if (receiveWithInvoiceDraftPath) return <Navigate replace to={receiveWithInvoiceDraftPath} />;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={`${SUPPLIER_BILLING_DOCUMENT_TYPE_LABELS[invoice.documentType]} ${invoice.documentNumber}`}
        titleSlot={
          <div className="flex items-center gap-2">
            <SupplierBillingStatusBadge status={invoice.status} />
            {invoice.source === SupplierBillingSourceValues.SELF_INVOICED && (
              <Badge variant="info">Self-invoiced</Badge>
            )}
            {isPosted && <SupplierBillingPaymentStatusBadge status={invoice.paymentStatus} />}
            {invoice.openHoldCount > 0 && (
              <Badge variant="warning">{`${pluralize('hold', invoice.openHoldCount, true)} on payment`}</Badge>
            )}
            {isPosted && invoice.openHoldCount === 0 && !invoice.isPayable && (
              <Badge variant="destructive">Payment blocked</Badge>
            )}
            <PartOfPurchaseChips purchases={invoice.purchases} />
          </div>
        }
        description={[invoice.supplierName, ...invoice.poNumbers].join(' · ')}
        actions={<SupplierBillingHeaderActions binding={binding} invoice={invoice} />}
      />

      <SupplierBillingHoldsAlert invoice={invoice} />

      <Tabs
        tabs={[
          {
            value: 'overview',
            label: 'Overview',
            permission: binding.permissions.view,
            content: <SupplierBillingOverview invoice={invoice} showSite={binding.spansSites} />,
          },
          {
            value: 'lines',
            label: 'Lines',
            count: counts?.lineCount,
            countLoading: countsLoading,
            permission: binding.permissions.view,
            content: <SupplierBillingLinesTable binding={binding} invoice={invoice} />,
          },
          {
            value: 'holds',
            label: 'Holds',
            count: counts?.holdCount,
            countLoading: countsLoading,
            permission: binding.permissions.view,
            content: <SupplierBillingHoldsTable binding={binding} invoice={invoice} />,
          },
        ]}
        value={activeTab}
        onValueChange={setActiveTab}
      />

      {binding.removal && invoice.status === SupplierBillingStatusValues.DRAFT && (
        <SupplierBillingDeleteZone removal={binding.removal} invoice={invoice} listPath={binding.listPath} />
      )}
    </div>
  );
};
