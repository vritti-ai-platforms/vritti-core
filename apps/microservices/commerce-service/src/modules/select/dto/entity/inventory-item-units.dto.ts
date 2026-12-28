import type { UnitByBatchDto } from '@domain/uom-conversions/dto/entity/unit-by-batch.dto';
import type { UnitRatioDto } from '@domain/uom-conversions/dto/entity/unit-ratio.dto';

export class InventoryItemUnitsDto {
  primaryUomId: string;
  primaryUomDecimals: number;
  displayUomId: string;
  cascadeUnits: boolean;
  units: UnitRatioDto[];
  // The unit whose size is measured batch by batch, none when every size is fixed
  unitByBatch: UnitByBatchDto | null;
}
