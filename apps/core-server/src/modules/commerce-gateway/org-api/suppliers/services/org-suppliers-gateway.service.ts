import type { SupplierItemCountsResponseDto } from '@commerce/supplier-items/dto/response/supplier-item-counts-response.dto';
import type { AddOrgSupplierItemDto } from '@commerce/suppliers/dto/request/add-org-supplier-item.dto';
import type { BulkSetSupplierActiveDto } from '@commerce/suppliers/dto/request/bulk-set-supplier-active.dto';
import type { BulkSetSupplierItemDefaultLeadTimeDto } from '@commerce/suppliers/dto/request/bulk-set-supplier-item-default-lead-time.dto';
import type { BulkSetSupplierItemMinOrderDto } from '@commerce/suppliers/dto/request/bulk-set-supplier-item-min-order.dto';
import type { CreateSupplierDto } from '@commerce/suppliers/dto/request/create-supplier.dto';
import type { UpdateSupplierDto } from '@commerce/suppliers/dto/request/update-supplier.dto';
import type { UpdateSupplierItemDto } from '@commerce/suppliers/dto/request/update-supplier-item.dto';
import type { CreatedSupplierResponseDto } from '@commerce/suppliers/dto/response/created-supplier-response.dto';
import type { SupplierCountsResponseDto } from '@commerce/suppliers/dto/response/supplier-counts-response.dto';
import type { SupplierItemResponseDto } from '@commerce/suppliers/dto/response/supplier-item-response.dto';
import type { SupplierItemTableResponseDto } from '@commerce/suppliers/dto/response/supplier-item-table-response.dto';
import type { SupplierResponseDto } from '@commerce/suppliers/dto/response/supplier-response.dto';
import type { SupplierTableResponseDto } from '@commerce/suppliers/dto/response/supplier-table-response.dto';
import { Injectable, Logger } from '@nestjs/common';
import { TableStateService } from '@vritti/api-sdk/data-table';
import { NatsClientService } from '@vritti/api-sdk/nats';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';

@Injectable()
export class OrgSuppliersGatewayService {
  private readonly logger = new Logger(OrgSuppliersGatewayService.name);

  constructor(
    private readonly nats: NatsClientService,
    private readonly tableStateService: TableStateService,
  ) {}

  // Creates a supplier of the organization
  create(dto: CreateSupplierDto): Promise<CreateResponseDto<CreatedSupplierResponseDto>> {
    this.logger.log(`org.suppliers.create — partyId: ${dto.partyId}, code: ${dto.code}`);
    return this.nats.send('commerce', 'org.suppliers.create', dto);
  }

  // Adds an item the supplier sells
  addItem(supplierId: string, dto: AddOrgSupplierItemDto): Promise<CreateResponseDto<SupplierItemResponseDto>> {
    this.logger.log(`org.suppliers.items.add — supplierId: ${supplierId}, item: ${dto.inventoryItemId}`);
    return this.nats.send('commerce', 'org.suppliers.items.add', { ...dto, supplierId });
  }

  // Updates a supplier's code or notes
  update(id: string, dto: UpdateSupplierDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.update — id: ${id}`);
    return this.nats.send('commerce', 'org.suppliers.update', { ...dto, id });
  }

  // Updates a supplier item
  updateItem(supplierId: string, supplierItemId: string, dto: UpdateSupplierItemDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.items.update — id: ${supplierItemId}`);
    return this.nats.send('commerce', 'org.suppliers.items.update', { ...dto, supplierId, supplierItemId });
  }

  // Activates or deactivates a supplier
  setActive(id: string, isActive: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.setActive — id: ${id}, isActive: ${isActive}`);
    return this.nats.send('commerce', 'org.suppliers.setActive', { id, isActive });
  }

  // Activates or deactivates several suppliers at once
  bulkSetActive(dto: BulkSetSupplierActiveDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.bulkSetActive — ${dto.ids.length} selected, isActive: ${dto.isActive}`);
    return this.nats.send('commerce', 'org.suppliers.bulkSetActive', { ids: dto.ids, isActive: dto.isActive });
  }

  // Blocks or unblocks buying from a supplier in every purchasing organization
  setPurchasingBlocked(id: string, purchasingBlocked: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.setPurchasingBlocked — id: ${id}, purchasingBlocked: ${purchasingBlocked}`);
    return this.nats.send('commerce', 'org.suppliers.setPurchasingBlocked', { id, purchasingBlocked });
  }

  // Blocks or unblocks posting a supplier's invoices and payments in every legal entity
  setPostingBlocked(id: string, postingBlocked: boolean): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.setPostingBlocked — id: ${id}, postingBlocked: ${postingBlocked}`);
    return this.nats.send('commerce', 'org.suppliers.setPostingBlocked', { id, postingBlocked });
  }

  // Sets (or clears) the minimum order of several supplier items
  bulkSetItemMinOrder(supplierId: string, dto: BulkSetSupplierItemMinOrderDto): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.items.bulkSetMinOrder — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'org.suppliers.items.bulkSetMinOrder', {
      supplierId,
      supplierItemIds: dto.supplierItemIds,
      minOrderQuantity: dto.minOrderQuantity ?? null,
    });
  }

  // Sets the default lead time of several supplier items
  bulkSetItemDefaultLeadTime(
    supplierId: string,
    dto: BulkSetSupplierItemDefaultLeadTimeDto,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.items.bulkSetDefaultLeadTime — supplierId: ${supplierId}`);
    return this.nats.send('commerce', 'org.suppliers.items.bulkSetDefaultLeadTime', {
      supplierId,
      supplierItemIds: dto.supplierItemIds,
      defaultLeadTimeDays: dto.defaultLeadTimeDays,
    });
  }

  // Returns a supplier with its party, registrations, licenses and extension counts
  findById(id: string): Promise<SupplierResponseDto> {
    this.logger.log(`org.suppliers.findById — id: ${id}`);
    return this.nats.send('commerce', 'org.suppliers.findById', { id });
  }

  // Returns a supplier item with its sites and prices
  findItemById(supplierItemId: string): Promise<SupplierItemResponseDto> {
    this.logger.log(`org.suppliers.items.findById — id: ${supplierItemId}`);
    return this.nats.send('commerce', 'org.suppliers.items.findById', { supplierItemId });
  }

  // Returns the organization's suppliers with the caller's stored table state
  async findForTable(userId: string): Promise<SupplierTableResponseDto> {
    this.logger.log('org.suppliers.table');
    const { state, activeViewId } = await this.tableStateService.getTableState(userId, 'commerce-org-suppliers');
    const { result, count } = await this.nats.send<{ result: SupplierResponseDto[]; count: number }>(
      'commerce',
      'org.suppliers.table',
      state,
    );
    return { result, count, state, activeViewId };
  }

  // Returns a supplier's items with the caller's stored table state
  async findItemsTable(supplierId: string, userId: string): Promise<SupplierItemTableResponseDto> {
    this.logger.log(`org.suppliers.items.table — supplierId: ${supplierId}`);
    const { state, activeViewId } = await this.tableStateService.getTableState(
      userId,
      `commerce-supplier-${supplierId}-items`,
    );
    const { result, count } = await this.nats.send<{ result: SupplierItemResponseDto[]; count: number }>(
      'commerce',
      'org.suppliers.items.table',
      { supplierId, ...state },
    );
    return { result, count, state, activeViewId };
  }

  // Counts a supplier's items, quotations and people
  findCounts(id: string): Promise<SupplierCountsResponseDto> {
    this.logger.log(`org.suppliers.findCounts — id: ${id}`);
    return this.nats.send('commerce', 'org.suppliers.findCounts', { id });
  }

  // Counts a supplier item's sites and prices
  findItemCounts(supplierItemId: string): Promise<SupplierItemCountsResponseDto> {
    this.logger.log(`org.suppliers.items.findCounts — id: ${supplierItemId}`);
    return this.nats.send('commerce', 'org.suppliers.items.findCounts', { supplierItemId });
  }

  // Deletes a supplier nothing references
  delete(id: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.delete — id: ${id}`);
    return this.nats.send('commerce', 'org.suppliers.delete', { id });
  }

  // Removes an item from a supplier
  unlinkItem(supplierId: string, supplierItemId: string): Promise<SuccessResponseDto> {
    this.logger.log(`org.suppliers.items.unlink — supplierId: ${supplierId}, id: ${supplierItemId}`);
    return this.nats.send('commerce', 'org.suppliers.items.unlink', { supplierId, supplierItemId });
  }
}
