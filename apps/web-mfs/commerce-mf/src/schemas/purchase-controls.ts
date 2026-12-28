// What the supplier sends before the goods
export const PurchaseConfirmationValues = {
  NONE: 'NONE',
  ORDER_CONFIRMATION: 'ORDER_CONFIRMATION',
  INBOUND_DELIVERY: 'INBOUND_DELIVERY',
} as const;
export type PurchaseConfirmation = (typeof PurchaseConfirmationValues)[keyof typeof PurchaseConfirmationValues];

export const PURCHASE_CONFIRMATION_LABELS: Record<PurchaseConfirmation, string> = {
  NONE: 'Nothing',
  ORDER_CONFIRMATION: 'Order confirmation',
  INBOUND_DELIVERY: 'Shipment announcement',
};

// How the supplier's invoice comes
export const PurchaseInvoicingValues = {
  SUPPLIER_INVOICE: 'SUPPLIER_INVOICE',
  INVOICE_WITH_GOODS: 'INVOICE_WITH_GOODS',
  SELF_INVOICING: 'SELF_INVOICING',
} as const;
export type PurchaseInvoicing = (typeof PurchaseInvoicingValues)[keyof typeof PurchaseInvoicingValues];

export const PURCHASE_INVOICING_LABELS: Record<PurchaseInvoicing, string> = {
  SUPPLIER_INVOICE: 'Supplier invoice',
  INVOICE_WITH_GOODS: 'Invoice with the goods',
  SELF_INVOICING: 'Self-invoicing',
};

// Whether goods may arrive with no order
export const PurchaseOrderingValues = {
  ORDER_REQUIRED: 'ORDER_REQUIRED',
  RECEIPT_WITHOUT_ORDER_ALLOWED: 'RECEIPT_WITHOUT_ORDER_ALLOWED',
} as const;
export type PurchaseOrdering = (typeof PurchaseOrderingValues)[keyof typeof PurchaseOrderingValues];

export const PURCHASE_ORDERING_LABELS: Record<PurchaseOrdering, string> = {
  ORDER_REQUIRED: 'Order first',
  RECEIPT_WITHOUT_ORDER_ALLOWED: 'Goods without an order',
};

// The options of a filter or a choice over one of the three settings
function optionsOf<T extends string>(labels: Record<T, string>, values: readonly T[]): { value: T; label: string }[] {
  return values.map((value) => ({ value, label: labels[value] }));
}

export const PURCHASE_CONFIRMATION_OPTIONS = optionsOf(
  PURCHASE_CONFIRMATION_LABELS,
  Object.values(PurchaseConfirmationValues),
);
export const PURCHASE_INVOICING_OPTIONS = optionsOf(PURCHASE_INVOICING_LABELS, Object.values(PurchaseInvoicingValues));
export const PURCHASE_ORDERING_OPTIONS = optionsOf(PURCHASE_ORDERING_LABELS, Object.values(PurchaseOrderingValues));

// The two of the settings each order line keeps for itself, started from the supplier's
export interface PurchaseLineControls {
  confirmation: PurchaseConfirmation;
  invoicing: PurchaseInvoicing;
}

// How buying from a supplier runs, as three settings that do not depend on each other
export interface PurchaseControls extends PurchaseLineControls {
  ordering: PurchaseOrdering;
}

// The three settings with whether the supplier is one of our own sites, which moves stock and follows none of them
export interface PurchaseWay extends PurchaseControls {
  fromOwnSite: boolean;
}
