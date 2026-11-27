import { LE_PURCHASE_ORDERS } from '@vritti/commerce-permissions/purchase-orders';
import { LE_SUPPLIER_BILLING } from '@vritti/commerce-permissions/supplier-billing';
import { buildSlug } from '@vritti/quantum-ui/slug';
import type { PurchaseOrderSupplierBillingBinding } from '@/components/supplier-billing/bindings';
import { newInvoiceSearch } from '@/components/supplier-billing/newInvoiceSearch';
import {
  LE_PURCHASE_ORDER_BILLING_TABLE_KEY,
  usePurchaseOrderBillingTable,
} from '@/hooks/legal-entity/supplier-billing';

// A purchase order's invoices at the legal entity; each opens in the supplier invoices feature, two levels up from the
// order, where a new one is started with the order's supplier and site
export const billingBinding: PurchaseOrderSupplierBillingBinding = {
  permissions: {
    view: LE_PURCHASE_ORDERS.billing.view,
    add: LE_SUPPLIER_BILLING.add,
  },
  spansSites: true,
  invoicePath: (invoice) => `../../supplier-billing/${buildSlug(invoice.documentNumber, invoice.id)}`,
  newInvoicePath: (purchaseOrder) =>
    `../../supplier-billing${newInvoiceSearch({ supplierId: purchaseOrder.supplierId, siteId: purchaseOrder.siteId })}`,
  tableKey: LE_PURCHASE_ORDER_BILLING_TABLE_KEY,
  tableSlug: (purchaseOrderId) => `commerce-le-purchase-order-${purchaseOrderId}-invoices`,
  useTable: usePurchaseOrderBillingTable,
};
