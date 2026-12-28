import { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import { UomConversionsDomainService } from '@domain/uom-conversions/services/uom-conversions.service';
import { Injectable } from '@nestjs/common';
import type { InventoryItemUnitsDto } from '../dto/entity/inventory-item-units.dto';

@Injectable()
export class InventoryItemUnitsService {
  constructor(
    private readonly inventoryItemsService: InventoryItemsDomainService,
    private readonly uomConversionsService: UomConversionsDomainService,
  ) {}

  // Returns the units a quantity of the item can be entered in, each with its exact ratio to the primary unit, the
  // primary unit and its decimals, the display unit, whether quantities break down through every pack and the unit measured
  // batch by batch
  async findUnits(inventoryItemId: string): Promise<InventoryItemUnitsDto> {
    const { uomId, uomDecimals, displayUomId, cascadeUnits, allowedUomIds } =
      await this.inventoryItemsService.findAllowedUomIds(inventoryItemId);
    const [units, unitByBatch] = await Promise.all([
      this.uomConversionsService.findUnitRatios(inventoryItemId, uomId, allowedUomIds),
      this.uomConversionsService.findUnitByBatch(inventoryItemId),
    ]);
    return {
      primaryUomId: uomId,
      primaryUomDecimals: uomDecimals,
      displayUomId,
      cascadeUnits,
      units,
      unitByBatch,
    };
  }
}
