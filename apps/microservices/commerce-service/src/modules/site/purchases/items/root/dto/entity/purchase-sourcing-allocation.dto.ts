import { PurchaseAllocationDto } from '@domain/purchase-item-allocations/dto/entity/purchase-allocation.dto';
import type { PurchaseAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';

export class PurchaseSourcingAllocationDto extends PurchaseAllocationDto {
  isEditable: boolean;

  // Shapes an allocation with where it stands and whether it may still change
  static fromAllocation(row: PurchaseAllocationRow, isEditable: boolean): PurchaseSourcingAllocationDto {
    const dto = Object.assign(new PurchaseSourcingAllocationDto(), PurchaseAllocationDto.from(row));
    dto.isEditable = isEditable;
    return dto;
  }
}
