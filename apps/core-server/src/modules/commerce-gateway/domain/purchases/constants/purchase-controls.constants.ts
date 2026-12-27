// How buying from a supplier runs, as three settings that do not depend on each other, named as commerce-service does
export const PurchaseConfirmationValues = {
  NONE: 'NONE',
  ORDER_CONFIRMATION: 'ORDER_CONFIRMATION',
  INBOUND_DELIVERY: 'INBOUND_DELIVERY',
} as const;
export type PurchaseConfirmation = (typeof PurchaseConfirmationValues)[keyof typeof PurchaseConfirmationValues];

export const PurchaseInvoicingValues = {
  SUPPLIER_INVOICE: 'SUPPLIER_INVOICE',
  INVOICE_WITH_GOODS: 'INVOICE_WITH_GOODS',
  SELF_INVOICING: 'SELF_INVOICING',
} as const;
export type PurchaseInvoicing = (typeof PurchaseInvoicingValues)[keyof typeof PurchaseInvoicingValues];

export const PurchaseOrderingValues = {
  ORDER_REQUIRED: 'ORDER_REQUIRED',
  RECEIPT_WITHOUT_ORDER_ALLOWED: 'RECEIPT_WITHOUT_ORDER_ALLOWED',
} as const;
export type PurchaseOrdering = (typeof PurchaseOrderingValues)[keyof typeof PurchaseOrderingValues];

export const PURCHASE_FLOW_STEPS = [
  'PURCHASE_ORDER',
  'ORDER_CONFIRMATION',
  'INBOUND_DELIVERY',
  'GOODS_RECEIPT',
  'RECEIVE_WITH_INVOICE',
  'SUPPLIER_INVOICE',
  'SELF_INVOICE',
] as const;
export type PurchaseFlowStep = (typeof PURCHASE_FLOW_STEPS)[number];
