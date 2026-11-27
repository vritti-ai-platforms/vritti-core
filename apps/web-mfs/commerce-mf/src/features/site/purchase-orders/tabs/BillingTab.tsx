import type React from 'react';
import { PurchaseOrderBillingTab } from '@/components/supplier-billing/tabs/PurchaseOrderBillingTab';
import type { PurchaseOrderDetail } from '@/schemas/purchase-orders';
import { billingBinding } from '../billingBinding';

interface InvoicesTabProps {
  purchaseOrder: PurchaseOrderDetail;
}

// The order's invoices at the session site, on the order's page
export const BillingTab: React.FC<InvoicesTabProps> = ({ purchaseOrder }) => (
  <PurchaseOrderBillingTab binding={billingBinding} purchaseOrder={purchaseOrder} />
);
