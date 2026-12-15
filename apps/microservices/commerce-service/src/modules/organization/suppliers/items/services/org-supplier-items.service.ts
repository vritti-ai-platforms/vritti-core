import { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import type { AddSupplierItemDto } from '@domain/supplier-items/dto/request/add-supplier-item.dto';
import type { UpdateSupplierItemDto } from '@domain/supplier-items/dto/request/update-supplier-item.dto';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import type { SupplierItemDto } from '@domain/suppliers/dto/entity/supplier.dto';
import { SuppliersDomainService } from '@domain/suppliers/services/suppliers.service';
import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class OrgSupplierItemsService {
  private readonly logger = new Logger(OrgSupplierItemsService.name);

  constructor(
    private readonly supplierItemsService: SupplierItemsDomainService,
    private readonly inventoryItemsService: InventoryItemsDomainService,
    private readonly suppliersService: SuppliersDomainService,
  ) {}

  // Adds an item to an outside supplier, its unit checked against the item's allowed units
  async addItem(
    supplierId: string,
    dto: Omit<AddSupplierItemDto, 'supplierId'>,
  ): Promise<CreateResponseDto<SupplierItemDto>> {
    this.logger.log(`addItem — supplierId=${supplierId}, itemId=${dto.inventoryItemId}, uomId=${dto.uomId}`);
    await this.suppliersService.assertExternal(supplierId, 'supplier items');
    const inventoryItemName = await this.assertUomAllowed(dto.inventoryItemId, dto.uomId);
    return this.supplierItemsService.addItem(supplierId, dto, inventoryItemName);
  }

  // Updates a supplier item, a new unit checked against the item's allowed units
  async updateItem(
    supplierId: string,
    supplierItemId: string,
    dto: Omit<UpdateSupplierItemDto, 'supplierId' | 'supplierItemId'>,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`updateItem — supplierItemId=${supplierItemId}${dto.uomId ? `, uomId=${dto.uomId}` : ''}`);
    if (dto.uomId !== undefined) {
      const inventoryItemId = await this.supplierItemsService.findInventoryItemIdFor(supplierItemId);
      if (!inventoryItemId) throw new NotFoundException('Supplier item not found.');
      await this.assertUomAllowed(inventoryItemId, dto.uomId);
    }
    return this.supplierItemsService.updateItem(supplierId, supplierItemId, dto);
  }

  // Rejects a unit outside the item's allowed units, returning the item's name
  private async assertUomAllowed(inventoryItemId: string, uomId: string): Promise<string> {
    const { name, allowedUomIds } = await this.inventoryItemsService.findAllowedUomIds(inventoryItemId);
    if (!allowedUomIds.includes(uomId)) {
      this.logger.warn(`assertUomAllowed rejected — itemId=${inventoryItemId}, uomId=${uomId}`);
      throw new BadRequestException({
        label: 'Invalid UOM',
        detail:
          "The selected unit of measure is not in this item's allowed UOM set. Define a per-item conversion first.",
      });
    }
    return name;
  }
}
