export const PURCHASE_STATUSES = ['OPEN', 'CLOSED', 'COMPLETED', 'CANCELLED'] as const;
export type PurchaseStatus = (typeof PURCHASE_STATUSES)[number];

export const PURCHASE_OWNER_SCOPES = ['SITE', 'PURCHASING_ORG'] as const;
export type PurchaseOwnerScope = (typeof PURCHASE_OWNER_SCOPES)[number];

export const PURCHASE_APPROVAL_STATUSES = ['DRAFT', 'SUBMITTED', 'REJECTED', 'APPROVED'] as const;
export type PurchaseApprovalStatus = (typeof PURCHASE_APPROVAL_STATUSES)[number];

export const PURCHASE_ITEM_SOURCES = ['MANUAL'] as const;
export type PurchaseItemSource = (typeof PURCHASE_ITEM_SOURCES)[number];

export const PURCHASE_ACTIONS = [
  'CHANGE_NOTES',
  'ENABLE_QUOTATIONS',
  'DISABLE_QUOTATIONS',
  'CHANGE_MIN_QUOTATIONS',
  'EDIT_ITEMS',
  'REQUEST_QUOTATION',
  'EDIT_ALLOCATIONS',
  'RELEASE_ITEMS',
  'CLOSE',
  'CANCEL',
  'DELETE',
  'SUBMIT',
  'WITHDRAW',
  'APPROVE',
  'REJECT',
] as const;
export type PurchaseAction = (typeof PURCHASE_ACTIONS)[number];

export const PURCHASE_OWNERSHIPS = ['SITE', 'CENTRAL'] as const;
export type PurchaseOwnership = (typeof PURCHASE_OWNERSHIPS)[number];

export const PURCHASE_ITEM_PROBLEM_CODES = ['PURCHASING_BLOCKED', 'LATE_TO_ORDER'] as const;
export type PurchaseItemProblemCode = (typeof PURCHASE_ITEM_PROBLEM_CODES)[number];

export const PURCHASE_ITEM_DOCUMENT_TYPES = [
  'PURCHASE_ORDER',
  'INBOUND_DELIVERY',
  'GOODS_RECEIPT',
  'SUPPLIER_BILLING',
] as const;
export type PurchaseItemDocumentType = (typeof PURCHASE_ITEM_DOCUMENT_TYPES)[number];

export const PURCHASE_SUMMARIES = [
  'DRAFT',
  'SUBMITTED',
  'REJECTED',
  'TO_SOURCE',
  'SOURCING',
  'RELEASED',
  'ORDERED',
  'PARTIALLY_RECEIVED',
  'RECEIVED',
] as const;
export type PurchaseSummary = (typeof PURCHASE_SUMMARIES)[number];

export const PURCHASE_ITEM_BUCKETS = [
  'NOT_ALLOCATED',
  'NEEDS_QUOTATIONS',
  'ALLOCATED',
  'READY',
  'ON_DRAFT',
  'ORDERED',
  'IN_TRANSIT',
  'RECEIVED',
  'INVOICED',
] as const;
export type PurchaseItemBucket = (typeof PURCHASE_ITEM_BUCKETS)[number];

export const PURCHASE_ALLOCATION_STATES = [
  'NOT_RELEASED',
  'READY',
  'ON_DRAFT',
  'PENDING_APPROVAL',
  'ORDERED',
  'RECEIVED',
  'INVOICED',
] as const;
export type PurchaseAllocationState = (typeof PURCHASE_ALLOCATION_STATES)[number];

export const PURCHASE_ITEM_LIST_STATES = ['NOT_ALLOCATED', ...PURCHASE_ALLOCATION_STATES] as const;
export type PurchaseItemListState = (typeof PURCHASE_ITEM_LIST_STATES)[number];
