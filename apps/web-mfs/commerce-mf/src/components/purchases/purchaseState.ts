import type { BadgeProps } from '@vritti/quantum-ui/Badge';
import type { Formatters } from '@vritti/quantum-ui/hooks';
import { pluralize } from '@vritti/quantum-ui/pluralize';
import {
  type PurchaseAllocation,
  PurchaseAllocationStateValues,
  PurchaseApprovalStatusValues,
  type PurchaseDetail,
  type PurchaseFlowChip,
  type PurchaseFlowStep,
  PurchaseFlowStepStateValues,
  type PurchaseItemProgressSummary,
  type PurchaseItemSupplierProgress,
  type PurchaseOwner,
  PurchaseOwnerScopeValues,
  type PurchaseProgress,
  type PurchaseProgressSegments,
  type PurchaseSiteOwner,
  PurchaseStatusValues,
  purchaseAllocationStateConfig,
  purchaseStatusConfig,
} from '@/schemas/purchases';
import { isProcessing, type PurchasesBinding } from './bindings';

export interface PurchaseBadgeState {
  label: string;
  variant: BadgeProps['variant'];
}

// The progress bar's stages in pipeline order (lightest to darkest), and the grey track for the rest
export const PURCHASE_PROGRESS: {
  track: { key: 'unallocated'; label: string };
  segments: { key: Exclude<keyof PurchaseProgressSegments, 'unallocated'>; label: string }[];
} = {
  track: { key: 'unallocated', label: 'Not allocated' },
  segments: [
    { key: 'allocated', label: 'Allocated' },
    { key: 'ordered', label: 'Ordered' },
    { key: 'inTransit', label: 'In transit' },
    { key: 'received', label: 'Received' },
    { key: 'invoiced', label: 'Invoiced' },
  ],
};

// The purchase's item count and how much of it is received
export function purchaseProgressCaption({ itemCount, segments }: PurchaseProgress, fmt: Formatters): string {
  return `${pluralize('item', itemCount, true)} · ${fmt.percent(segments.received + segments.invoiced).primary} received`;
}

// A plain step chain with nothing started, for a purchase type's flow
export function upcomingFlow(steps: PurchaseFlowStep[]): PurchaseFlowChip[] {
  return steps.map((step) => ({ step, state: PurchaseFlowStepStateValues.UPCOMING }));
}

// An allocation's state chip: where it stands, naming the POs it is on once on one
export function allocationState(allocation: Pick<PurchaseAllocation, 'state' | 'poNumbers'>): PurchaseBadgeState {
  const { label, variant } = purchaseAllocationStateConfig[allocation.state];
  const numbers = allocation.poNumbers;
  const namesDocument =
    allocation.state === PurchaseAllocationStateValues.ON_DRAFT ||
    allocation.state === PurchaseAllocationStateValues.ORDERED;
  return { label: namesDocument && numbers.length > 0 ? `${label} ${numbers.join(', ')}` : label, variant };
}

// The site that owns a purchase (raised by it or handed to it), or null for the purchasing organization's own
export function ownerSite(purchase: { owner: PurchaseOwner }): PurchaseSiteOwner | null {
  return purchase.owner.scope === PurchaseOwnerScopeValues.SITE ? purchase.owner : null;
}

// Whether the purchasing organization buys a purchase: approved (its own purchases always are) and open
export function isBuying(purchase: Pick<PurchaseDetail, 'status' | 'approvalStatus'>): boolean {
  return (
    purchase.approvalStatus === PurchaseApprovalStatusValues.APPROVED && purchase.status === PurchaseStatusValues.OPEN
  );
}

// Why the purchasing organization can't buy a purchase now — allocate, set order dates, request quotations: it isn't
// approved yet, or it is no longer open
export function buyingTip(purchase: Pick<PurchaseDetail, 'status' | 'approvalStatus' | 'owner'>): string {
  switch (purchase.approvalStatus) {
    case PurchaseApprovalStatusValues.DRAFT:
      return ownerSite(purchase)
        ? 'Still a draft at its site; approve it before buying.'
        : 'Still a draft; approve it before buying.';
    case PurchaseApprovalStatusValues.SUBMITTED:
      return 'Waiting for approval; approve it before buying.';
    case PurchaseApprovalStatusValues.REJECTED:
      return ownerSite(purchase)
        ? 'Rejected and back with its site; approve it before buying.'
        : 'Rejected; approve it before buying.';
    default:
      return `The purchase is ${purchaseStatusConfig[purchase.status].label.toLowerCase()}.`;
  }
}

// Why an item can't be allocated further: it is released in full, or the purchase is no longer open
export function allocationLockTip(purchase: Pick<PurchaseDetail, 'status'>): string {
  return purchase.status === PurchaseStatusValues.OPEN
    ? 'The item is released in full — unrelease an allocation to change it.'
    : `The purchase is ${purchaseStatusConfig[purchase.status].label.toLowerCase()}.`;
}

// Why an allocation can't change: it is released, or the purchase is no longer open
export function releasedAllocationTip(purchase: Pick<PurchaseDetail, 'status'>): string {
  return purchase.status === PurchaseStatusValues.OPEN
    ? 'It is released — unrelease it to change it.'
    : `The purchase is ${purchaseStatusConfig[purchase.status].label.toLowerCase()}.`;
}

// Why the workspace can't change a purchase or its items: a workspace that only raises purchases changes just the ones
// it raised while they are drafts or rejected (withdrawing a submitted one first; an approved one is the purchasing
// organization's), and none changes a purchase that is no longer open
export function purchaseChangeTip(
  binding: PurchasesBinding,
  purchase: Pick<PurchaseDetail, 'purchaseNumber' | 'status' | 'approvalStatus' | 'owner'>,
): string {
  if (!isProcessing(binding) && ownerSite(purchase) === null) {
    return `"${purchase.purchaseNumber}" was raised by the purchasing organization; only it changes it.`;
  }
  if (!isProcessing(binding) && purchase.status === PurchaseStatusValues.OPEN) {
    if (purchase.approvalStatus === PurchaseApprovalStatusValues.SUBMITTED) {
      return `"${purchase.purchaseNumber}" is submitted for approval; withdraw it to change it.`;
    }
    if (purchase.approvalStatus === PurchaseApprovalStatusValues.APPROVED) {
      return `"${purchase.purchaseNumber}" is approved; only the purchasing organization changes it now.`;
    }
  }
  return `The purchase is ${purchaseStatusConfig[purchase.status].label.toLowerCase()}.`;
}

// How much of a quantity another covers, capped at 100
export function coveragePercent(part: number, whole: number): number {
  return whole > 0 ? Math.min(100, (part / whole) * 100) : 0;
}

// How far a quantity has got as shares of a whole, each stage's share net of the stages ahead of it
export function progressSegments(
  quantities: Omit<PurchaseItemSupplierProgress, 'supplierId' | 'supplierName' | 'display'>,
  whole: number,
): PurchaseProgressSegments {
  const share = (qty: number) => coveragePercent(qty, whole);
  const invoiced = share(quantities.invoiced);
  const received = Math.max(invoiced, share(quantities.received));
  const inTransit = Math.max(received, share(quantities.received + quantities.inTransit));
  const ordered = Math.max(inTransit, share(quantities.ordered));
  const allocated = Math.max(ordered, share(quantities.allocated));
  return {
    invoiced,
    received: received - invoiced,
    inTransit: inTransit - received,
    ordered: ordered - inTransit,
    allocated: allocated - ordered,
    unallocated: 100 - allocated,
  };
}

// How far one item has got as shares of its quantity
export function itemProgressSegments(item: PurchaseItemProgressSummary): PurchaseProgressSegments {
  return progressSegments(
    {
      allocated: item.allocatedPrimaryQty,
      ordered: item.orderedPrimaryQty,
      inTransit: item.inTransitPrimaryQty,
      received: item.receivedPrimaryQty,
      invoiced: item.invoicedPrimaryQty,
    },
    item.primaryQty,
  );
}
