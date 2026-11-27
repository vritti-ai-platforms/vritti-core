import { SITE_PURCHASE_ORDERS } from '@vritti/commerce-permissions/purchase-orders';
import { SITE_SUPPLIERS } from '@vritti/commerce-permissions/suppliers';
import { buildSlug } from '@vritti/quantum-ui/slug';
import type { PurchaseOrderSupplierBillingBinding } from '@/components/supplier-billing/bindings';
import { newInvoiceSearch } from '@/components/supplier-billing/newInvoiceSearch';
import { SITE_PURCHASE_ORDER_BILLING_TABLE_KEY, usePurchaseOrderBillingTable } from '@/hooks/site/supplier-billing';

const supplierPath = (supplier: { supplierId: string; supplierName: string }) =>
  `../../suppliers/${buildSlug(supplier.supplierName, supplier.supplierId)}`;

// A purchase order's invoices at its site; invoices live on the supplier's page two levels up from the order, where a
// new one is started on its Invoices tab
export const billingBinding: PurchaseOrderSupplierBillingBinding = {
  permissions: {
    view: SITE_PURCHASE_ORDERS.billing.view,
    add: SITE_SUPPLIERS.billing.add,
  },
  spansSites: false,
  invoicePath: (invoice) => `${supplierPath(invoice)}/billing/${buildSlug(invoice.documentNumber, invoice.id)}`,
  newInvoicePath: (purchaseOrder) => `${supplierPath(purchaseOrder)}${newInvoiceSearch({}, { tab: 'billing' })}`,
  tableKey: SITE_PURCHASE_ORDER_BILLING_TABLE_KEY,
  tableSlug: (purchaseOrderId) => `commerce-site-purchase-order-${purchaseOrderId}-invoices`,
  useTable: usePurchaseOrderBillingTable,
};
