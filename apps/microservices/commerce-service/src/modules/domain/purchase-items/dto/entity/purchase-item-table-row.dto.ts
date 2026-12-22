import type { PurchaseItemBucket, PurchaseItemSupplierProgress } from '@/db/schema';
import type { PurchaseItemTableRow } from '../../repositories/purchase-items.repository';

export type PurchaseItemFacets = Record<PurchaseItemBucket | 'ALL', number>;

// What needs a buyer's attention on a purchase item before it can be bought
export const PurchaseItemProblemCodeValues = {
  PURCHASING_BLOCKED: 'PURCHASING_BLOCKED',
  LATE_TO_ORDER: 'LATE_TO_ORDER',
} as const;
export type PurchaseItemProblemCode =
  (typeof PurchaseItemProblemCodeValues)[keyof typeof PurchaseItemProblemCodeValues];

export interface PurchaseItemProblemDto {
  code: PurchaseItemProblemCode;
  detail: string;
}

// What stops a purchase item being bought: the site having blocked buying it, with why
// When a purchase line is ordered (its order date, else today at its site), the supplier's lead time, when it must be
// ordered by to arrive when needed, and whether it is late to order
export type OrderBySchedule = {
  // Today at the line's site
  today: string;
  orderDay: string;
  leadTimeDays: number | null;
  orderBy: string | null;
  lateToOrder: boolean;
};

// When one supplier an item is allocated to must be ordered by, by its own lead time, and whether it is late to order
export interface SupplierOrderByDto {
  supplierId: string;
  supplierName: string;
  orderBy: string | null;
  leadTimeDays: number | null;
  lateToOrder: boolean;
}

// An item's schedule: its order day, the earliest of its suppliers' order-by dates with that supplier's lead time, late
// when any supplier is, and each supplier's own; no order-by date until it is allocated
export type ItemOrderBySchedule = OrderBySchedule & { bySupplier: SupplierOrderByDto[] };

export function purchaseItemProblemsOf(
  row: { purchasingBlockedReason: string | null },
  schedule: OrderBySchedule,
): PurchaseItemProblemDto[] {
  const problems: PurchaseItemProblemDto[] = [];
  if (row.purchasingBlockedReason !== null) {
    problems.push({
      code: PurchaseItemProblemCodeValues.PURCHASING_BLOCKED,
      detail: `Purchasing is blocked at this site: ${row.purchasingBlockedReason}`,
    });
  }
  if (schedule.lateToOrder) {
    problems.push({
      code: PurchaseItemProblemCodeValues.LATE_TO_ORDER,
      detail: "Past its order-by date: ordered now, its supplier's lead time can't get it here by its needed-by date",
    });
  }
  return problems;
}

export class PurchaseItemTableRowDto {
  id: string;
  inventoryItemId: string;
  siteId: string;
  purchasingGroupId: string;
  isCallersGroup: boolean;
  inventoryItemName: string;
  inventoryItemCode: string;
  categoryName: string;
  primaryUomSymbol: string;
  primaryQty: number;
  allocatedPrimaryQty: number;
  orderedPrimaryQty: number;
  inTransitPrimaryQty: number;
  receivedPrimaryQty: number;
  invoicedPrimaryQty: number;
  quotingSupplierCount: number;
  suppliers: PurchaseItemSupplierProgress[];
  problems: PurchaseItemProblemDto[];
  // Whether the site's rules buy it only from what the legal entity set up as its suppliers' items
  sourcingRulesRequired: boolean;
  preferredSupplierId: string | null;
  neededBy: string | null;
  // The earliest of its suppliers' order-by dates; none until it is allocated or when it is needed by no date
  orderBy: string | null;
  // Today at its site, and its order date, else today
  today: string;
  orderDay: string;
  // The lead time of the supplier its order-by date comes from; null when none is known
  leadTimeDays: number | null;
  // The earliest delivery its live purchase orders expect; null while none is on one
  expectedDeliveryDate: string | null;
  supplierOrderBys: SupplierOrderByDto[];
  defaultOrderDate: string | null;
  notes: string | null;
  // What its released allocations cover; releasedAt is set once they cover it all and none is left to release
  releasedPrimaryQty: number;
  releasedAt: string | null;
  releasedBy: string | null;

  // Shapes a purchase item with how far it has got, who supplies it, when it must be ordered by and what needs attention
  static from(row: PurchaseItemTableRow, schedule: ItemOrderBySchedule): PurchaseItemTableRowDto {
    const dto = new PurchaseItemTableRowDto();
    dto.id = row.id;
    dto.inventoryItemId = row.inventoryItemId;
    dto.siteId = row.siteId;
    dto.purchasingGroupId = row.purchasingGroupId;
    dto.isCallersGroup = row.isCallersGroup;
    dto.inventoryItemName = row.inventoryItemName;
    dto.inventoryItemCode = row.inventoryItemCode;
    dto.categoryName = row.categoryName;
    dto.primaryUomSymbol = row.primaryUomSymbol;
    dto.primaryQty = row.primaryQty;
    dto.allocatedPrimaryQty = row.allocatedPrimaryQty;
    dto.orderedPrimaryQty = row.orderedPrimaryQty;
    dto.inTransitPrimaryQty = row.inTransitPrimaryQty;
    dto.receivedPrimaryQty = row.receivedPrimaryQty;
    dto.invoicedPrimaryQty = row.invoicedPrimaryQty;
    dto.quotingSupplierCount = row.quotingSupplierCount;
    dto.suppliers = row.suppliers;
    dto.problems = purchaseItemProblemsOf(row, schedule);
    dto.sourcingRulesRequired = row.sourcingRulesRequired;
    dto.preferredSupplierId = row.preferredSupplierId;
    dto.neededBy = row.neededBy;
    dto.orderBy = schedule.orderBy;
    dto.today = schedule.today;
    dto.orderDay = schedule.orderDay;
    dto.leadTimeDays = schedule.leadTimeDays;
    dto.expectedDeliveryDate = row.expectedDeliveryDate;
    dto.supplierOrderBys = schedule.bySupplier;
    dto.defaultOrderDate = row.defaultOrderDate;
    dto.notes = row.notes;
    dto.releasedPrimaryQty = row.releasedPrimaryQty;
    dto.releasedAt = row.releasedAt?.toISOString() ?? null;
    dto.releasedBy = row.releasedBy;
    return dto;
  }
}
