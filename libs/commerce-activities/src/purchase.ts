import type { ActivityEntry, ActivityRef } from '@vritti/platform/activity';
import { type CommerceActivitySubject, CommerceActivitySubjectTypeValues } from './subjects';

export const PURCHASE_ACTIVITY_ACTIONS = [
  'purchase.created',
  'purchase.notes_changed',
  'purchase.submitted',
  'purchase.withdrawn',
  'purchase.approved',
  'purchase.rejected',
  'purchase.quotations_required',
  'purchase.quotations_not_required',
  'purchase.min_quotations_changed',
  'purchase.items_added',
  'purchase.item_changed',
  'purchase.items_removed',
  'purchase.items_needed_by_set',
  'purchase.items_order_date_set',
  'purchase.closed',
  'purchase.cancelled',
  'purchase.completed',
  'purchase.deleted',
] as const;
export type PurchaseActivityAction = (typeof PURCHASE_ACTIVITY_ACTIONS)[number];
export const PurchaseActivityActionValues = {
  CREATED: 'purchase.created',
  NOTES_CHANGED: 'purchase.notes_changed',
  SUBMITTED: 'purchase.submitted',
  WITHDRAWN: 'purchase.withdrawn',
  APPROVED: 'purchase.approved',
  REJECTED: 'purchase.rejected',
  QUOTATIONS_REQUIRED: 'purchase.quotations_required',
  QUOTATIONS_NOT_REQUIRED: 'purchase.quotations_not_required',
  MIN_QUOTATIONS_CHANGED: 'purchase.min_quotations_changed',
  ITEMS_ADDED: 'purchase.items_added',
  ITEM_CHANGED: 'purchase.item_changed',
  ITEMS_REMOVED: 'purchase.items_removed',
  ITEMS_NEEDED_BY_SET: 'purchase.items_needed_by_set',
  ITEMS_ORDER_DATE_SET: 'purchase.items_order_date_set',
  CLOSED: 'purchase.closed',
  CANCELLED: 'purchase.cancelled',
  COMPLETED: 'purchase.completed',
  DELETED: 'purchase.deleted',
} as const satisfies Record<string, PurchaseActivityAction>;

type NoParams = Record<string, never>;

export type PurchaseActivityItem = ActivityRef & { quantity?: number; unit?: string };

export interface PurchaseActivityParamsByAction {
  'purchase.created': NoParams;
  'purchase.notes_changed': NoParams;
  'purchase.submitted': NoParams;
  'purchase.withdrawn': NoParams;
  'purchase.approved': NoParams;
  'purchase.rejected': { reason: string };
  'purchase.quotations_required': { minQuotations: number };
  'purchase.quotations_not_required': { reason: string };
  'purchase.min_quotations_changed': { reason: string | null };
  'purchase.items_added': { items: PurchaseActivityItem[] };
  'purchase.item_changed': { item: ActivityRef; unit: string };
  'purchase.items_removed': { items: PurchaseActivityItem[] };
  'purchase.items_needed_by_set': { items: ActivityRef[]; neededBy: string | null };
  'purchase.items_order_date_set': { items: ActivityRef[]; defaultOrderDate: string | null; movedAllocations: number };
  'purchase.closed': { reason: string | null };
  'purchase.cancelled': { reason: string };
  'purchase.completed': NoParams;
  'purchase.deleted': NoParams;
}

export type PurchaseActivityEntry = ActivityEntry<PurchaseActivityParamsByAction>;

// Returns the activity subject of a purchase
export function purchaseActivitySubject(purchaseId: string): CommerceActivitySubject<'PURCHASE'> {
  return { type: CommerceActivitySubjectTypeValues.PURCHASE, id: purchaseId };
}
