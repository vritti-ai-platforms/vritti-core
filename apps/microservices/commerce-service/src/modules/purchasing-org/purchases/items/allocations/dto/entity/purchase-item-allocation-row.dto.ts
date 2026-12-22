import type { PurchaseAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import type { OrderBySchedule } from '@domain/purchase-items/dto/entity/purchase-item-table-row.dto';
import type { DisplayUomQuantityDto } from '@domain/uom-conversions/dto/entity/display-uom-quantity.dto';
import { PurchaseSourcingAllocationDto } from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-sourcing-allocation.dto';

export class PurchaseItemAllocationRowDisplayDto {
  primaryUomQty: DisplayUomQuantityDto | null;
  orderedPrimaryQty: DisplayUomQuantityDto | null;
  receivedPrimaryQty: DisplayUomQuantityDto | null;
  invoicedPrimaryQty: DisplayUomQuantityDto | null;
}

export class PurchaseItemAllocationRowDto extends PurchaseSourcingAllocationDto {
  // The latest day to order so it arrives when the item is needed; none when it is needed by no date
  orderBy: string | null;
  lateToOrder: boolean;
  // Today at the item's site, and its order date, else today
  today: string;
  orderDay: string;
  // Its supplier's lead time in its unit at the site; null when none is known
  leadTimeDays: number | null;
  // The earliest delivery its live purchase orders expect; null while it is on none
  expectedDeliveryDate: string | null;
  display: PurchaseItemAllocationRowDisplayDto;

  // Shapes an allocation of a purchase item with where it stands, when it must be ordered by and how far it got, its
  // primary-unit quantities also in the item's display unit
  static fromRow(
    row: PurchaseAllocationRow,
    schedule: OrderBySchedule,
    isEditable: boolean,
    display: PurchaseItemAllocationRowDisplayDto,
  ): PurchaseItemAllocationRowDto {
    const dto = Object.assign(
      new PurchaseItemAllocationRowDto(),
      PurchaseSourcingAllocationDto.fromAllocation(row, isEditable),
    );
    dto.orderBy = schedule.orderBy;
    dto.lateToOrder = schedule.lateToOrder;
    dto.today = schedule.today;
    dto.orderDay = schedule.orderDay;
    dto.leadTimeDays = schedule.leadTimeDays;
    dto.expectedDeliveryDate = row.expectedDeliveryDate;
    dto.display = display;
    return dto;
  }
}
