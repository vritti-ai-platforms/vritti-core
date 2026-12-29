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

// What a supplier invoice line is matched to: the goods received, or the order, which it may then come before
export const PurchaseInvoiceMatchingValues = {
  GOODS_RECEIPT: 'GOODS_RECEIPT',
  PURCHASE_ORDER: 'PURCHASE_ORDER',
} as const;
export type PurchaseInvoiceMatching =
  (typeof PurchaseInvoiceMatchingValues)[keyof typeof PurchaseInvoiceMatchingValues];

// Whether a goods receipt completes the delivery of the order line it counts
export const ReceiptDeliveryCompletionValues = {
  AUTOMATIC: 'AUTOMATIC',
  COMPLETED: 'COMPLETED',
  MORE_EXPECTED: 'MORE_EXPECTED',
} as const;
export type ReceiptDeliveryCompletion =
  (typeof ReceiptDeliveryCompletionValues)[keyof typeof ReceiptDeliveryCompletionValues];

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
