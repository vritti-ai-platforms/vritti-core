import type { PurchaseAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import type { DisplayUomQuantityDto } from '@domain/uom-conversions/dto/entity/display-uom-quantity.dto';
import { PurchaseSourcingAllocationDto } from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-sourcing-allocation.dto';

export class PurchaseItemAllocationRowDisplayDto {
  primaryUomQty: DisplayUomQuantityDto | null;
  orderedPrimaryQty: DisplayUomQuantityDto | null;
  receivedPrimaryQty: DisplayUomQuantityDto | null;
  invoicedPrimaryQty: DisplayUomQuantityDto | null;
}

export class PurchaseItemAllocationRowDto extends PurchaseSourcingAllocationDto {
  display: PurchaseItemAllocationRowDisplayDto;

  // Shapes an allocation of a purchase item with where it stands and how far it got, its primary-unit quantities also in
  // the item's display unit
  static fromRow(
    row: PurchaseAllocationRow,
    isEditable: boolean,
    display: PurchaseItemAllocationRowDisplayDto,
  ): PurchaseItemAllocationRowDto {
    const dto = Object.assign(
      new PurchaseItemAllocationRowDto(),
      PurchaseSourcingAllocationDto.fromAllocation(row, isEditable),
    );
    dto.display = display;
    return dto;
  }
}
