import { pluralize } from '@vritti/quantum-ui/pluralize';
import {
  PurchaseAllocationStateValues,
  type PurchaseItemListRow,
  type PurchaseType,
  PurchaseTypeValues,
} from '@/schemas/purchases';

// The purchase types that never go on a purchase order: received directly, or a stock transfer from a site of ours
const NOT_ON_PO_TYPES: PurchaseType[] = [
  PurchaseTypeValues.DIRECT_PURCHASE,
  PurchaseTypeValues.DIRECT_RECEIPT,
  PurchaseTypeValues.STOCK_TRANSFER,
];

// Whether a row's item may be released: allocated in full and not released yet
export function isReleasable(row: PurchaseItemListRow): boolean {
  return row.allocationId !== null && !row.released && row.fullyAllocated;
}

// Whether a row can join a draft PO: released with quantity left to order, from a supplier that orders on POs
export function isOrderable(row: PurchaseItemListRow): boolean {
  return (
    row.state === PurchaseAllocationStateValues.READY &&
    row.purchaseType !== null &&
    !NOT_ON_PO_TYPES.includes(row.purchaseType)
  );
}

// Whether a row waits for a direct receipt: released with quantity left, from a supplier received directly
export function isDirectlyReceivable(row: PurchaseItemListRow): boolean {
  return row.state === PurchaseAllocationStateValues.READY && row.purchaseType === PurchaseTypeValues.DIRECT_RECEIPT;
}

// The tip of a bulk action some of whose picked rows it can't take, or nothing when it takes them all
export function ineligibleTip(
  rows: PurchaseItemListRow[],
  eligible: (row: PurchaseItemListRow) => boolean,
  why: string,
): string | undefined {
  const ineligible = rows.filter((row) => !eligible(row)).length;
  return ineligible > 0 ? `${pluralize('picked row', ineligible, true)} ${why}; untick them first.` : undefined;
}
