import type { PurchaseItemAllocationRow, PurchaseItemTableRow, PurchaseItemView } from '@/schemas/purchases';
import type { PurchaseScheduleDates } from './purchaseSchedule';

// A purchase item's schedule: no order date means it orders as of today; its order-by date is the earliest of its
// suppliers'; it stops being ordered once released
export function itemScheduleDates(item: PurchaseItemTableRow | PurchaseItemView): PurchaseScheduleDates {
  return {
    neededBy: item.neededBy,
    orderBy: item.orderBy,
    orderDay: item.orderDay,
    today: item.today,
    ordersToday: item.defaultOrderDate === null,
    leadTimeDays: item.leadTimeDays,
    expectedDeliveryDate: item.expectedDeliveryDate,
    released: item.releasedAt !== null,
    fullyReceived: item.receivedPrimaryQty >= item.primaryQty,
    allocated: item.supplierOrderBys.length > 0,
    suppliers: item.supplierOrderBys.map((supplier) => ({
      name: supplier.supplierName,
      orderBy: supplier.orderBy,
      leadTimeDays: supplier.leadTimeDays,
      late: supplier.lateToOrder,
    })),
  };
}

// An allocation's schedule, against its item's needed-by date: it stops being ordered once it is released
export function allocationScheduleDates(
  allocation: PurchaseItemAllocationRow,
  neededBy: string | null,
): PurchaseScheduleDates {
  return {
    neededBy,
    orderBy: allocation.orderBy,
    orderDay: allocation.orderDay,
    today: allocation.today,
    ordersToday: allocation.orderDate === null,
    leadTimeDays: allocation.leadTimeDays,
    expectedDeliveryDate: allocation.expectedDeliveryDate,
    released: allocation.releasedAt !== null,
    fullyReceived: allocation.receivedPrimaryQty >= allocation.primaryUomQty,
    allocated: true,
    suppliers: [],
  };
}
