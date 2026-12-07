import type { PackagingTypeDto } from '@domain/packaging-types/dto/entity/packaging-type.dto';
import { CreatePackagingTypeDto } from '@domain/packaging-types/dto/request/create-packaging-type.dto';
import { UpdatePackagingTypeDto } from '@domain/packaging-types/dto/request/update-packaging-type.dto';
import { PackagingTypesDomainService } from '@domain/packaging-types/services/packaging-types.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Controller()
export class PackagingTypesRootController {
  private readonly logger = new Logger(PackagingTypesRootController.name);

  constructor(private readonly service: PackagingTypesDomainService) {}

  // Creates a packaging type
  @MessagePattern({ cmd: 'org.packagingTypes.create' })
  async create(@Payload() dto: CreatePackagingTypeDto): Promise<CreateResponseDto<{ id: string; code: string }>> {
    this.logger.log(`packagingTypes.create — code: ${dto.code}, name: ${dto.name}`);
    return this.service.create(dto);
  }

  // Updates a packaging type's code, name, size or active flag
  @MessagePattern({ cmd: 'org.packagingTypes.update' })
  async update(@Payload() dto: UpdatePackagingTypeDto): Promise<SuccessResponseDto> {
    this.logger.log(`packagingTypes.update — id: ${dto.id}`);
    return this.service.update(dto);
  }

  // Returns a single packaging type with its items
  @MessagePattern({ cmd: 'org.packagingTypes.findById' })
  async findById(@Payload() data: { id: string }): Promise<PackagingTypeDto> {
    this.logger.log(`packagingTypes.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Returns paginated packaging types with their item counts
  @MessagePattern({ cmd: 'org.packagingTypes.table' })
  async table(@Payload() state: TableState): Promise<{ result: PackagingTypeDto[]; count: number }> {
    this.logger.log('packagingTypes.table');
    return this.service.findForTable(state);
  }

  // Deletes a packaging type and its items
  @MessagePattern({ cmd: 'org.packagingTypes.delete' })
  async delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`packagingTypes.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
