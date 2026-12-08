import { LE_PURCHASE_ORDERS } from '@vritti/commerce-permissions/purchase-orders';
import { LE_SUPPLIER_BILLING } from '@vritti/commerce-permissions/supplier-billing';
import { dialogLink } from '@vritti/quantum-ui/hooks';
import { buildSlug } from '@vritti/quantum-ui/slug';
import { NEW_INVOICE_LINK } from '@/components/supplier-billing/AddSupplierBilling';
import type { PurchaseOrderSupplierBillingBinding } from '@/components/supplier-billing/bindings';
import {
  LE_PURCHASE_ORDER_BILLING_TABLE_KEY,
  usePurchaseOrderBillingTable,
} from '@/hooks/legal-entity/supplier-billing';
import { supplierBillingPath } from '@/utils/featurePaths';

// A purchase order's invoices at the legal entity; each opens in the supplier invoices feature, where a new one is
// started with the order's supplier and site
export const billingBinding: PurchaseOrderSupplierBillingBinding = {
  permissions: {
    view: LE_PURCHASE_ORDERS.billing.view,
    add: LE_SUPPLIER_BILLING.add,
  },
  spansSites: true,
  invoicePath: (paths, invoice) => supplierBillingPath(paths, buildSlug(invoice.documentNumber, invoice.id)),
  newInvoicePath: (paths, purchaseOrder) =>
    supplierBillingPath(
      paths,
      dialogLink(NEW_INVOICE_LINK, { supplierId: purchaseOrder.supplierId, siteId: purchaseOrder.siteId }),
    ),
  tableKey: LE_PURCHASE_ORDER_BILLING_TABLE_KEY,
  tableSlug: (purchaseOrderId) => `commerce-le-purchase-order-${purchaseOrderId}-invoices`,
  useTable: usePurchaseOrderBillingTable,
};
