import { AddPackagingTypeItemDto } from '@domain/packaging-types/dto/request/add-packaging-type-item.dto';
import { UpdatePackagingTypeItemDto } from '@domain/packaging-types/dto/request/update-packaging-type-item.dto';
import { PackagingTypeItemsDomainService } from '@domain/packaging-types/services/packaging-type-items.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class PackagingTypeItemsController {
  private readonly logger = new Logger(PackagingTypeItemsController.name);

  constructor(private readonly service: PackagingTypeItemsDomainService) {}

  // Adds a Packaging inventory item with the quantity one package uses
  @MessagePattern({ cmd: 'org.packagingTypes.items.add' })
  async add(@Payload() dto: AddPackagingTypeItemDto): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(
      `packagingTypes.items.add — packagingTypeId: ${dto.packagingTypeId}, inventoryItemId: ${dto.inventoryItemId}`,
    );
    return this.service.add(dto);
  }

  // Changes the quantity of an item one package uses
  @MessagePattern({ cmd: 'org.packagingTypes.items.update' })
  async update(@Payload() dto: UpdatePackagingTypeItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`packagingTypes.items.update — packagingTypeId: ${dto.packagingTypeId}, id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Removes an item from a packaging type
  @MessagePattern({ cmd: 'org.packagingTypes.items.remove' })
  async remove(@Payload() data: { packagingTypeId: string; id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`packagingTypes.items.remove — packagingTypeId: ${data.packagingTypeId}, id: ${data.id}`);
    return this.service.remove(data.packagingTypeId, data.id);
  }
}
