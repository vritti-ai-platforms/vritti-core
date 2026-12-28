import { Alert } from '@vritti/quantum-ui/Alert';
import { Card, CardContent, CardHeader, CardTitle } from '@vritti/quantum-ui/Card';
import { DetailField } from '@vritti/quantum-ui/DetailField';
import { useWorkspaceCurrency, useWorkspaceTimeZone } from '@vritti/quantum-ui/hooks';
import type React from 'react';
import { PURCHASE_ORDERING_LABELS } from '@/schemas/purchase-controls';
import {
  type PurchaseOrderDetail,
  PurchaseOrderStatusValues,
  PurchaseOrderSupplyCostKindValues,
} from '@/schemas/purchase-orders';
import { rateOfRatio } from '@/utils/exchangeRatio';
import type { PurchaseOrdersBinding } from '../bindings';
import {
  PurchaseOrderBillingStatusBadge,
  PurchaseOrderReceiptStatusBadge,
  PurchaseOrderStatusBadge,
} from '../PurchaseOrderStatusBadge';
import { SupplierContactCard } from '../SupplierContactCard';

interface OverviewTabProps {
  binding: PurchaseOrdersBinding;
  purchaseOrder: PurchaseOrderDetail;
  showSite: boolean;
}

// The order's header: who it is with, how far it is received and invoiced, when, its total — at the supplying
// site's cost where no invoice follows — and, in another currency than
// the legal entity's, its rate; who asked to send and approved it, and why it was last rejected while back in draft;
// and whom and where it goes to at the supplier
export const OverviewTab: React.FC<OverviewTabProps> = ({ binding, purchaseOrder, showSite }) => {
  const leCurrencyCode = useWorkspaceCurrency();
  const timeZone = useWorkspaceTimeZone(purchaseOrder.siteId) ?? undefined;
  const { data: supplyCost, isLoading: isCostLoading } = binding.useSupplyCost(purchaseOrder.id, {
    enabled: purchaseOrder.supplyingSiteId !== null,
  });
  const isForeignCurrency = purchaseOrder.currencyCode !== leCurrencyCode;
  const isRejectedDraft =
    purchaseOrder.status === PurchaseOrderStatusValues.DRAFT && purchaseOrder.rejectionReason !== null;

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle>Details</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-6">
          {isRejectedDraft && (
            <Alert
              variant="destructive"
              title="Rejected — change it and send it again"
              description={`“${purchaseOrder.rejectionReason}”`}
            />
          )}
          <div className="grid grid-cols-2 gap-6">
            <DetailField label="PO Number" type="string" mono value={purchaseOrder.poNumber} />
            <DetailField label="Supplier" type="string" value={purchaseOrder.supplierName} />
            {showSite && <DetailField label="Site" type="string" value={purchaseOrder.siteName} />}
            <DetailField
              label="Status"
              type="string"
              value={<PurchaseOrderStatusBadge status={purchaseOrder.status} />}
            />
            <DetailField
              label="Receipt"
              type="string"
              value={<PurchaseOrderReceiptStatusBadge status={purchaseOrder.receiptStatus} />}
            />
            <DetailField
              label="Invoice"
              type="string"
              value={<PurchaseOrderBillingStatusBadge status={purchaseOrder.invoiceStatus} />}
            />
            <DetailField label="Order Date" type="date" value={purchaseOrder.orderDate} />
            <DetailField label="Tax Date" type="date" value={purchaseOrder.taxDate} />
            {supplyCost?.kind === PurchaseOrderSupplyCostKindValues.COST ? (
              <DetailField label="Total at Cost Price, No Invoice" type="currency" value={supplyCost.totalCost} />
            ) : supplyCost?.kind === PurchaseOrderSupplyCostKindValues.NOT_SHOWN ? (
              <DetailField label="Total Amount" type="string" value="No invoice" />
            ) : (
              <DetailField
                label="Total Amount"
                type="currency"
                value={isCostLoading ? null : purchaseOrder.totalAmount}
                exchangeRate={rateOfRatio(purchaseOrder.exchangeRate)}
              />
            )}
            {isForeignCurrency && (
              <DetailField
                label={`1 ${purchaseOrder.currencyCode} in ${leCurrencyCode}`}
                type="number"
                value={rateOfRatio(purchaseOrder.exchangeRate)}
              />
            )}
            {isForeignCurrency && (
              <DetailField
                label="Goods Receipts Convert At"
                type="string"
                value={purchaseOrder.exchangeRateFixed ? "This order's rate" : 'The rate on the day they arrive'}
              />
            )}
            {Object.entries(purchaseOrder.conversionRates).map(([currencyCode, rate]) => (
              <DetailField
                key={currencyCode}
                label={`1 ${currencyCode} in ${purchaseOrder.currencyCode}`}
                type="number"
                value={rate ? rateOfRatio(rate) : undefined}
              />
            ))}
            {purchaseOrder.supplyingSiteId === null && (
              <DetailField label="Ordering" type="string" value={PURCHASE_ORDERING_LABELS[purchaseOrder.ordering]} />
            )}
            {purchaseOrder.sendRequestedAt && (
              <>
                <DetailField label="Send Requested By" type="string" value={purchaseOrder.sendRequestedByName} />
                <DetailField
                  label="Send Requested At"
                  type="dateTime"
                  value={purchaseOrder.sendRequestedAt}
                  timeZone={timeZone}
                />
              </>
            )}
            {purchaseOrder.approvedAt && (
              <>
                <DetailField label="Approved By" type="string" value={purchaseOrder.approvedByName} />
                <DetailField label="Approved At" type="dateTime" value={purchaseOrder.approvedAt} timeZone={timeZone} />
              </>
            )}
            {isRejectedDraft && (
              <>
                <DetailField label="Rejected By" type="string" value={purchaseOrder.rejectedByName} />
                <DetailField label="Rejected At" type="dateTime" value={purchaseOrder.rejectedAt} timeZone={timeZone} />
              </>
            )}
            <DetailField label="Created At" type="dateTime" value={purchaseOrder.createdAt} timeZone={timeZone} />
            <DetailField label="Notes" type="string" value={purchaseOrder.notes} className="col-span-2" />
          </div>
        </CardContent>
      </Card>
      <SupplierContactCard binding={binding} purchaseOrder={purchaseOrder} />
    </div>
  );
};
