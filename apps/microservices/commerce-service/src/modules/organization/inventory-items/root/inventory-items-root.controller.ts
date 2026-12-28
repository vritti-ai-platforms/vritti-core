import type { InventoryItemDto } from '@domain/inventory-items/dto/entity/inventory-item.dto';
import type { InventoryItemDetailDto } from '@domain/inventory-items/dto/entity/inventory-item-detail.dto';
import type { OrgInventoryItemCountsDto } from '@domain/inventory-items/dto/entity/org-inventory-item-counts.dto';
import { UpdateInventoryItemDto } from '@domain/inventory-items/dto/request/update-inventory-item.dto';
import { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { SearchState, SortCondition } from '@vritti/api-sdk/conditions';
import type { TableFilters, TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { CreateOrgInventoryItemDto } from './dto/request/create-org-inventory-item.dto';
import { OrgInventoryItemsService } from './services/inventory-items-root.service';

@Controller()
export class InventoryItemsRootController {
  private readonly logger = new Logger(InventoryItemsRootController.name);

  constructor(
    private readonly service: InventoryItemsDomainService,
    private readonly rootService: OrgInventoryItemsService,
  ) {}

  // Creates a master inventory item (asserts the category is a leaf)
  @MessagePattern({ cmd: 'org.inventoryItems.create' })
  async create(@Payload() dto: CreateOrgInventoryItemDto): Promise<CreateResponseDto<{ id: string; sku: string }>> {
    this.logger.log(`inventoryItems.create — name: ${dto.name}, sku: ${dto.sku}`);
    return this.rootService.create(dto);
  }

  // Updates a master inventory item
  @MessagePattern({ cmd: 'org.inventoryItems.update' })
  async update(@Payload() dto: UpdateInventoryItemDto): Promise<SuccessResponseDto> {
    const { id, ...updateData } = dto;
    this.logger.log(`inventoryItems.update — id: ${id}`);
    return this.rootService.update(id, updateData);
  }

  // Returns a single master inventory item by ID
  @MessagePattern({ cmd: 'org.inventoryItems.findById' })
  async findById(@Payload() data: { id: string }): Promise<InventoryItemDetailDto> {
    this.logger.log(`inventoryItems.findById — id: ${data.id}`);
    return this.service.findById(data.id);
  }

  // Org-wide master list of inventory items
  @MessagePattern({ cmd: 'org.inventoryItems.table' })
  async table(@Payload() state: TableState): Promise<{ result: InventoryItemDto[]; count: number }> {
    this.logger.log('inventoryItems.table');
    return this.service.findForOrgTable(state);
  }

  // Keyset master feed for the mobile infinite list
  @MessagePattern({ cmd: 'org.inventoryItems.feed' })
  async feed(
    @Payload()
    query: {
      filters: TableFilters;
      search?: SearchState | null;
      sort?: SortCondition[];
      limit?: number;
      cursor?: string;
    },
  ): Promise<{
    edges: { cursor: string; node: InventoryItemDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    this.logger.log('inventoryItems.feed');
    return this.service.findForFeed(query);
  }

  // Counts an inventory item's UOM conversions, MRPs and suppliers, one per tab of its detail page
  @MessagePattern({ cmd: 'org.inventoryItems.findCounts' })
  async findCounts(@Payload() data: { id: string }): Promise<OrgInventoryItemCountsDto> {
    this.logger.log(`inventoryItems.findCounts — id: ${data.id}`);
    return this.service.findOrgCounts(data.id);
  }

  // Deletes a master inventory item
  @MessagePattern({ cmd: 'org.inventoryItems.delete' })
  async delete(@Payload() data: { id: string }): Promise<SuccessResponseDto> {
    this.logger.log(`inventoryItems.delete — id: ${data.id}`);
    return this.service.delete(data.id);
  }
}
