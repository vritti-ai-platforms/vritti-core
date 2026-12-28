import { pluralize } from '@vritti/quantum-ui/pluralize';
import {
  PURCHASE_CONFIRMATION_LABELS,
  PURCHASE_INVOICING_LABELS,
  PURCHASE_ORDERING_LABELS,
  PurchaseConfirmationValues,
  PurchaseInvoicingValues,
  PurchaseOrderingValues,
  type PurchaseWay,
} from '@/schemas/purchase-controls';
import { PurchaseAllocationStateValues, type PurchaseItemListRow } from '@/schemas/purchases';

// Whether goods are ordered before anything arrives; stock from one of our own sites always is
function ordersFirst(way: PurchaseWay): boolean {
  return way.fromOwnSite || way.ordering === PurchaseOrderingValues.ORDER_REQUIRED;
}

// How a row's supplier is bought from, in a line
export function purchaseWayLabel(way: PurchaseWay): string {
  if (way.fromOwnSite) return 'Stock transfer';
  return [
    PURCHASE_ORDERING_LABELS[way.ordering],
    ...(way.confirmation === PurchaseConfirmationValues.NONE ? [] : [PURCHASE_CONFIRMATION_LABELS[way.confirmation]]),
    PURCHASE_INVOICING_LABELS[way.invoicing],
  ].join(' · ');
}

// Whether a row's item may be released: allocated in full and not released yet
export function isReleasable(row: PurchaseItemListRow): boolean {
  return row.allocationId !== null && !row.released && row.fullyAllocated;
}

// Whether a row can join a draft PO: released with quantity left to order, from a supplier that orders on POs
export function isOrderable(row: PurchaseItemListRow): boolean {
  return row.state === PurchaseAllocationStateValues.READY && row.purchaseWay !== null && ordersFirst(row.purchaseWay);
}

// Whether a row waits for a direct receipt: released with quantity left, from a supplier whose goods arrive with
// no order and whose invoice does not come with them
export function isDirectlyReceivable(row: PurchaseItemListRow): boolean {
  return (
    row.state === PurchaseAllocationStateValues.READY &&
    row.purchaseWay !== null &&
    !ordersFirst(row.purchaseWay) &&
    row.purchaseWay.invoicing !== PurchaseInvoicingValues.INVOICE_WITH_GOODS
  );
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
