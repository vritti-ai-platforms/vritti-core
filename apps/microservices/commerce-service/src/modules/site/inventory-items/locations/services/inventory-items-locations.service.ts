import type { InventoryItemLocationDto } from '@domain/inventory-item-locations/dto/entity/inventory-item-location.dto';
import { InventoryItemLocationsDomainService } from '@domain/inventory-item-locations/services/inventory-item-locations.service';
import { InventoryItemsDomainService } from '@domain/inventory-items/services/inventory-items.service';
import { Injectable, Logger } from '@nestjs/common';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

// Top-level service for inventory-item locations endpoints.
@Injectable()
export class InventoryItemsLocationsService {
  private readonly logger = new Logger(InventoryItemsLocationsService.name);

  constructor(
    private readonly inventoryItemsService: InventoryItemsDomainService,
    private readonly itemLocationsService: InventoryItemLocationsDomainService,
  ) {}

  async create(
    inventoryItemId: string,
    data: { locationId: string; isBlocked?: boolean },
  ): Promise<CreateResponseDto<InventoryItemLocationDto>> {
    this.logger.log(`create — inventoryItemId=${inventoryItemId}, locationId=${data.locationId}`);
    await this.inventoryItemsService.findById(inventoryItemId);
    return this.itemLocationsService.create(inventoryItemId, data);
  }

  async update(
    id: string,
    data: { isBlocked: boolean },
  ): Promise<SuccessResponseDto & { data: InventoryItemLocationDto }> {
    this.logger.log(`update — id=${id}`);
    return this.itemLocationsService.update(id, data);
  }

  async findForTable(
    inventoryItemId: string,
    state: TableState,
  ): Promise<{ result: InventoryItemLocationDto[]; count: number }> {
    this.logger.log(`findForTable — inventoryItemId=${inventoryItemId}`);
    await this.inventoryItemsService.findById(inventoryItemId);
    return this.itemLocationsService.findForTable(inventoryItemId, state);
  }

  // Keyset location configs for the mobile Relay feed (can exceed 100 locations).
  async findLocationsFeed(
    inventoryItemId: string,
    limit: number,
    cursor?: string,
  ): Promise<{
    edges: { cursor: string; node: InventoryItemLocationDto }[];
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
  }> {
    this.logger.log(`findLocationsFeed — inventoryItemId=${inventoryItemId} limit=${limit}`);
    await this.inventoryItemsService.findById(inventoryItemId);
    return this.itemLocationsService.findLocationsFeed(inventoryItemId, limit, cursor);
  }

  async delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`delete — id=${id}`);
    return this.itemLocationsService.delete(id);
  }
}
