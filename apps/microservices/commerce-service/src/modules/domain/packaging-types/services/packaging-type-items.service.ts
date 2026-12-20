import { isSerialTracked } from '@domain/delivery-allocations/delivery-stock-plan';
import { Injectable, Logger } from '@nestjs/common';
import { BadRequestException, ConflictException, NotFoundException } from '@vritti/api-sdk/exceptions';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { InventoryItemTypeValues } from '@/db/schema';
import type { PackagingTypeItemRow } from '../dto/entity/packaging-type.dto';
import type { AddPackagingTypeItemDto } from '../dto/request/add-packaging-type-item.dto';
import type { UpdatePackagingTypeItemDto } from '../dto/request/update-packaging-type-item.dto';
import { PackagingTypeItemsDomainRepository } from '../repositories/packaging-type-items.repository';

@Injectable()
export class PackagingTypeItemsDomainService {
  private readonly logger = new Logger(PackagingTypeItemsDomainService.name);

  constructor(private readonly repository: PackagingTypeItemsDomainRepository) {}

  // Adds a Packaging inventory item, not tracked by serial number, with the quantity one package uses
  async add(data: AddPackagingTypeItemDto): Promise<CreateResponseDto<{ id: string }>> {
    const candidate = await this.repository.findCandidate(data.packagingTypeId, data.inventoryItemId);
    if (!candidate) throw new NotFoundException('Packaging type not found.');
    if (candidate.name === null) throw new NotFoundException('Inventory item not found.');
    if (candidate.type !== InventoryItemTypeValues.PACKAGING || isSerialTracked(candidate.tracking ?? undefined)) {
      throw new BadRequestException({
        label: 'Not Packaging',
        detail: 'Choose an item of type Packaging that is not tracked by serial number.',
        errors: [{ field: 'inventoryItemId', message: 'Not a packaging item' }],
      });
    }
    if (candidate.alreadyAdded) {
      throw new ConflictException({
        label: 'Item Already Added',
        detail: `"${candidate.name}" is already in "${candidate.packagingTypeName}". Edit its quantity instead.`,
        errors: [{ field: 'inventoryItemId', message: 'Already added' }],
      });
    }

    const entity = await this.repository.create({
      packagingTypeId: data.packagingTypeId,
      inventoryItemId: data.inventoryItemId,
      quantity: data.quantity,
    });
    this.logger.log(`Added inventory item ${data.inventoryItemId} to packaging type ${data.packagingTypeId}`);
    return {
      success: true,
      message: `"${candidate.name}" added to "${candidate.packagingTypeName}".`,
      data: { id: entity.id },
    };
  }

  // Changes the quantity of an item one package uses
  async update(dto: UpdatePackagingTypeItemDto): Promise<SuccessResponseDto> {
    const existing = await this.findRowOrThrow(dto.packagingTypeId, dto.id);
    await this.repository.update(dto.id, { quantity: dto.quantity });
    this.logger.log(`Updated packaging type item ${dto.id} — quantity: ${dto.quantity}`);
    return { success: true, message: `Quantity of "${existing.inventoryItemName}" updated successfully.` };
  }

  // Removes an item from a packaging type
  async remove(packagingTypeId: string, id: string): Promise<SuccessResponseDto> {
    const existing = await this.findRowOrThrow(packagingTypeId, id);
    await this.repository.delete(id);
    this.logger.log(`Removed inventory item ${existing.inventoryItemId} from packaging type ${packagingTypeId}`);
    return { success: true, message: `"${existing.inventoryItemName}" removed from the packaging type.` };
  }

  // Loads an item of the packaging type, throwing when it is missing or belongs to another packaging type
  private async findRowOrThrow(packagingTypeId: string, id: string): Promise<PackagingTypeItemRow> {
    const row = await this.repository.findDetail(id);
    if (!row || row.packagingTypeId !== packagingTypeId) {
      throw new NotFoundException('Packaging type item not found.');
    }
    return row;
  }
}
