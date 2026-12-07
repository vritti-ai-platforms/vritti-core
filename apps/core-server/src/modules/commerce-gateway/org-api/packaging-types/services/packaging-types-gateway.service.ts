import type { AddPackagingTypeItemDto } from '@commerce/packaging-types/dto/request/add-packaging-type-item.dto';
import type { CreatePackagingTypeDto } from '@commerce/packaging-types/dto/request/create-packaging-type.dto';
import type { UpdatePackagingTypeDto } from '@commerce/packaging-types/dto/request/update-packaging-type.dto';
import type { UpdatePackagingTypeItemDto } from '@commerce/packaging-types/dto/request/update-packaging-type-item.dto';
import type { CreatedPackagingTypeItemResponseDto } from '@commerce/packaging-types/dto/response/created-packaging-type-item-response.dto';
import type { CreatedPackagingTypeResponseDto } from '@commerce/packaging-types/dto/response/created-packaging-type-response.dto';
import type { PackagingTypeResponseDto } from '@commerce/packaging-types/dto/response/packaging-type-response.dto';
import type { PackagingTypeTableResponseDto } from '@commerce/packaging-types/dto/response/packaging-type-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class PackagingTypesGatewayService {
  private readonly logger = new Logger(PackagingTypesGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Creates a new packaging type
  create(dto: CreatePackagingTypeDto): Promise<CreateResponseDto<CreatedPackagingTypeResponseDto>> {
    this.logger.log(`org.packagingTypes.create — code: ${dto.code}`);
    return this.nats.send('commerce', 'org.packagingTypes.create', dto);
  }

  // Adds a Packaging inventory item to a packaging type
  addItem(
    packagingTypeId: string,
    dto: AddPackagingTypeItemDto,
  ): Promise<CreateResponseDto<CreatedPackagingTypeItemResponseDto>> {
    this.logger.log(
      `org.packagingTypes.items.add — packagingTypeId: ${packagingTypeId}, inventoryItemId: ${dto.inventoryItemId}`,
    );
    return this.nats.send('commerce', 'org.packagingTypes.items.add', { packagingTypeId, ...dto });
  }

  // Updates a packaging type by ID
  update(id: string, dto: UpdatePackagingTypeDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.packagingTypes.update — id: ${id}`);
    return this.nats.send('commerce', 'org.packagingTypes.update', { id, ...dto });
  }

  // Changes how much of an item one package uses
  updateItem(packagingTypeId: string, id: string, dto: UpdatePackagingTypeItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.packagingTypes.items.update — packagingTypeId: ${packagingTypeId}, id: ${id}`);
    return this.nats.send('commerce', 'org.packagingTypes.items.update', { packagingTypeId, id, ...dto });
  }

  // Finds a packaging type by ID, with its items
  findById(id: string): Promise<PackagingTypeResponseDto> {
    this.logger.log(`org.packagingTypes.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.packagingTypes.findById', { id });
  }

  // Returns paginated, filtered and sorted packaging types for the data table
  async findForTable(userId: string): Promise<PackagingTypeTableResponseDto> {
    this.logger.log('org.packagingTypes.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-org-packaging-types');

    const { result, count } = await this.nats.send<{ result: PackagingTypeResponseDto[]; count: number }>(
      'commerce',
      'org.packagingTypes.table',
      state,
    );

    return { result, count, state, activeViewId };
  }

  // Deletes a packaging type and its items
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.packagingTypes.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.packagingTypes.delete', { id });
  }

  // Removes an item from a packaging type
  removeItem(packagingTypeId: string, id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.packagingTypes.items.remove — packagingTypeId: ${packagingTypeId}, id: ${id}`);
    return this.nats.send('commerce', 'org.packagingTypes.items.remove', { packagingTypeId, id });
  }
}
