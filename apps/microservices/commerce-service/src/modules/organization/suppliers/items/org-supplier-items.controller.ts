import type { SupplierItemCountsDto } from '@domain/supplier-items/dto/entity/supplier-item-counts.dto';
import { AddSupplierItemDto } from '@domain/supplier-items/dto/request/add-supplier-item.dto';
import { BulkSetSupplierItemDefaultLeadTimeDto } from '@domain/supplier-items/dto/request/bulk-set-supplier-item-default-lead-time.dto';
import { BulkSetSupplierItemMinOrderDto } from '@domain/supplier-items/dto/request/bulk-set-supplier-item-min-order.dto';
import { UpdateSupplierItemDto } from '@domain/supplier-items/dto/request/update-supplier-item.dto';
import { SupplierItemsDomainService } from '@domain/supplier-items/services/supplier-items.service';
import type { SupplierItemDetailDto, SupplierItemDto } from '@domain/suppliers/dto/entity/supplier.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { OrgSupplierItemsService } from './services/org-supplier-items.service';

@Controller()
export class OrgSupplierItemsController {
  private readonly logger = new Logger(OrgSupplierItemsController.name);

  constructor(
    private readonly domainService: SupplierItemsDomainService,
    private readonly localService: OrgSupplierItemsService,
  ) {}

  // Adds an item to a supplier
  @MessagePattern({ cmd: 'org.suppliers.items.add' })
  addItem(@Payload() data: AddSupplierItemDto): Promise<CreateResponseDto<SupplierItemDto>> {
    const { supplierId, ...itemData } = data;
    this.logger.log(`org.suppliers.items.add — item: ${itemData.inventoryItemId}`);
    return this.localService.addItem(supplierId, itemData);
  }

  // Updates a supplier item
  @MessagePattern({ cmd: 'org.suppliers.items.update' })
  updateItem(@Payload() data: UpdateSupplierItemDto): Promise<SuccessResponseDto> {
    const { supplierId, supplierItemId, ...itemData } = data;
    this.logger.log(`org.suppliers.items.update — id: ${supplierItemId}`);
    return this.localService.updateItem(supplierId, supplierItemId, itemData);
  }

  // Sets the minimum order of several supplier items
  @MessagePattern({ cmd: 'org.suppliers.items.bulkSetMinOrder' })
  bulkSetItemMinOrder(@Payload() dto: BulkSetSupplierItemMinOrderDto): Promise<SuccessResponseDto> {
    this.logger.log('org.suppliers.items.bulkSetMinOrder');
    return this.domainService.bulkSetMinOrder(dto);
  }

  // Sets the default lead time of several supplier items
  @MessagePattern({ cmd: 'org.suppliers.items.bulkSetDefaultLeadTime' })
  bulkSetItemDefaultLeadTime(@Payload() dto: BulkSetSupplierItemDefaultLeadTimeDto): Promise<SuccessResponseDto> {
    this.logger.log('org.suppliers.items.bulkSetDefaultLeadTime');
    return this.domainService.bulkSetDefaultLeadTime(dto);
  }

  // Returns a supplier item with its sites and prices
  @MessagePattern({ cmd: 'org.suppliers.items.findById' })
  findItemById(@Payload() data: { supplierItemId: string }): Promise<SupplierItemDetailDto> {
    this.logger.log(`org.suppliers.items.findById — id: ${data.supplierItemId}`);
    return this.domainService.findItemDetail(data.supplierItemId);
  }

  // Returns a supplier's items for the table
  @MessagePattern({ cmd: 'org.suppliers.items.table' })
  itemsTable(
    @Payload() data: { supplierId: string } & TableState,
  ): Promise<{ result: SupplierItemDto[]; count: number }> {
    this.logger.log('org.suppliers.items.table');
    const { supplierId, ...state } = data;
    return this.domainService.findForTable(supplierId, state);
  }

  // Counts a supplier item's sites and prices, one per tab of its detail page
  @MessagePattern({ cmd: 'org.suppliers.items.findCounts' })
  findItemCounts(@Payload() data: { supplierItemId: string }): Promise<SupplierItemCountsDto> {
    this.logger.log(`org.suppliers.items.findCounts — id: ${data.supplierItemId}`);
    return this.domainService.findCounts(data.supplierItemId);
  }

  // Removes an item from a supplier
  @MessagePattern({ cmd: 'org.suppliers.items.unlink' })
  unlinkItem(@Payload() data: { supplierId: string; supplierItemId: string }): Promise<SuccessResponseDto> {
    this.logger.log('org.suppliers.items.unlink');
    return this.domainService.unlinkItem(data.supplierId, data.supplierItemId);
  }
}
