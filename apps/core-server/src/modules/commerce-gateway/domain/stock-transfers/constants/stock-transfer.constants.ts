export const StockTransferStatusValues = {
  DRAFT: 'DRAFT',
  REQUESTED: 'REQUESTED',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
} as const;
export type StockTransferStatus = (typeof StockTransferStatusValues)[keyof typeof StockTransferStatusValues];

export const StockTransferViewValues = {
  INCOMING: 'INCOMING',
  OUTGOING: 'OUTGOING',
} as const;
export type StockTransferView = (typeof StockTransferViewValues)[keyof typeof StockTransferViewValues];

export const StockTransferDocumentTypeValues = {
  DELIVERY_NOTE: 'DELIVERY_NOTE',
  TAX_INVOICE: 'TAX_INVOICE',
} as const;
export type StockTransferDocumentType =
  (typeof StockTransferDocumentTypeValues)[keyof typeof StockTransferDocumentTypeValues];

// Between two legal entities, whose loss stock written off in transit is
export const StockTransferLossBearerValues = {
  SUPPLYING: 'SUPPLYING',
  RECEIVING: 'RECEIVING',
} as const;
export type StockTransferLossBearer =
  (typeof StockTransferLossBearerValues)[keyof typeof StockTransferLossBearerValues];

export const StockTransferActionValues = {
  EDIT: 'EDIT',
  REQUEST: 'REQUEST',
  CANCEL: 'CANCEL',
  DELETE: 'DELETE',
  RECEIVE: 'RECEIVE',
  ISSUE: 'ISSUE',
} as const;
export type StockTransferAction = (typeof StockTransferActionValues)[keyof typeof StockTransferActionValues];

// One saved state per table; both views of the transfers list share theirs, the view being a query parameter
export const STOCK_TRANSFER_TABLE_SLUGS = {
  transfers: 'commerce-site-stock-transfers',
  items: 'commerce-site-stock-transfer-items',
  issues: 'commerce-site-stock-transfer-issues',
  receipts: 'commerce-site-stock-transfer-receipts',
} as const;

export const PO_STOCK_TRANSFER_TABLE_SLUGS = {
  transfers: 'commerce-po-stock-transfers',
  items: 'commerce-po-stock-transfer-items',
  issues: 'commerce-po-stock-transfer-issues',
  receipts: 'commerce-po-stock-transfer-receipts',
} as const;
