import { PurchaseAllocationDto } from '@domain/purchase-item-allocations/dto/entity/purchase-allocation.dto';
import type { PurchaseAllocationRow } from '@domain/purchase-item-allocations/repositories/purchase-item-allocations.repository';
import type { InternalSupplyPriceDto } from '@/modules/site/internal-supply/dto/entity/internal-supply-price.dto';

export class PurchaseSourcingAllocationDto extends PurchaseAllocationDto {
  isEditable: boolean;
  // What one unit comes to from one of our sites, whose allocations keep no price; null for any other supplier
  supplyPrice: InternalSupplyPriceDto | null;

  // Shapes an allocation with where it stands, whether it may still change and what one of our sites asks for it
  static fromAllocation(
    row: PurchaseAllocationRow,
    isEditable: boolean,
    supplyPrice: InternalSupplyPriceDto | null,
  ): PurchaseSourcingAllocationDto {
    const dto = Object.assign(new PurchaseSourcingAllocationDto(), PurchaseAllocationDto.from(row));
    dto.isEditable = isEditable;
    dto.supplyPrice = supplyPrice;
    return dto;
  }
}
