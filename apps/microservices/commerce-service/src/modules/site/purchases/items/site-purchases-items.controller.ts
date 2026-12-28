import type { PurchaseItemFacets } from '@domain/purchase-items/dto/entity/purchase-item-table-row.dto';
import { BulkCreateSitePurchaseItemsDto } from '@domain/purchase-items/dto/request/bulk-create-site-purchase-items.dto';
import { BulkDeletePurchaseItemsDto } from '@domain/purchase-items/dto/request/bulk-delete-purchase-items.dto';
import { BulkSetPurchaseItemsNeededByDto } from '@domain/purchase-items/dto/request/bulk-set-purchase-items-needed-by.dto';
import { CreateSitePurchaseItemDto } from '@domain/purchase-items/dto/request/create-site-purchase-item.dto';
import { UpdateSitePurchaseItemDto } from '@domain/purchase-items/dto/request/update-site-purchase-item.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders, type NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcNatsHeaders, RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import type { PurchaseItemAllocationRowDto } from '@/modules/purchasing-org/purchases/items/allocations/dto/entity/purchase-item-allocation-row.dto';
import type { PurchaseItemCandidateRowDto } from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-candidate-row.dto';
import type { PurchaseItemRowDto } from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-row.dto';
import type { PurchaseItemSiteStockDto } from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-site-stock.dto';
import type {
  PurchaseItemCountsDto,
  PurchaseItemDocumentDto,
  PurchaseItemProgressDto,
  PurchaseItemViewDto,
} from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-view.dto';
import { SitePurchasesItemsService } from './services/site-purchases-items.service';

@Controller()
export class SitePurchasesItemsController {
  private readonly logger = new Logger(SitePurchasesItemsController.name);

  constructor(private readonly service: SitePurchasesItemsService) {}

  // Adds an item to a purchase the site raised
  @MessagePattern({ cmd: 'site.purchases.items.create' })
  create(
    @Payload() dto: CreateSitePurchaseItemDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`site.purchases.items.create — id: ${dto.id}, item: ${dto.inventoryItemId}`);
    return this.service.create(dto, headers);
  }

  // Adds many items to a purchase the site raised at once, each a new line
  @MessagePattern({ cmd: 'site.purchases.items.bulkCreate' })
  bulkCreate(
    @Payload() dto: BulkCreateSitePurchaseItemsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ added: number }>> {
    this.logger.log(`site.purchases.items.bulkCreate — id: ${dto.id}, ${dto.items.length} items`);
    return this.service.bulkCreate(dto, headers);
  }

  // Changes an item of a purchase the site raised while it is not allocated or released
  @MessagePattern({ cmd: 'site.purchases.items.update' })
  update(
    @Payload() dto: UpdateSitePurchaseItemDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.update — id: ${dto.id}, item: ${dto.itemId}`);
    return this.service.update(dto, headers);
  }

  // Sets or clears the needed-by date of many items of a purchase the site raised while none is allocated or released
  @MessagePattern({ cmd: 'site.purchases.items.bulkSetNeededBy' })
  bulkSetNeededBy(
    @Payload() dto: BulkSetPurchaseItemsNeededByDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.bulkSetNeededBy — id: ${dto.id}, ${dto.purchaseItemIds.length} items`);
    return this.service.bulkSetNeededBy(dto, headers);
  }

  // Returns one item of a purchase the site sees
  @MessagePattern({ cmd: 'site.purchases.items.findById' })
  findById(
    @Payload() data: { id: string; itemId: string },
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<PurchaseItemViewDto> {
    this.logger.log(`site.purchases.items.findById — id: ${data.id}, item: ${data.itemId}`);
    return this.service.findById(data.id, data.itemId, sites);
  }

  // Returns one page of the site's items on a purchase with how far each has got
  @MessagePattern({ cmd: 'site.purchases.items.table' })
  table(
    @Payload() data: { id: string } & TableState,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<{ result: PurchaseItemRowDto[]; count: number }> {
    const { id, ...state } = data;
    this.logger.log(`site.purchases.items.table — id: ${id}`);
    return this.service.findForTable(id, state, sites);
  }

  // Returns one page of the items the site carries that a purchase it raised does not hold yet, to add from
  @MessagePattern({ cmd: 'site.purchases.items.candidatesTable' })
  candidatesTable(
    @Payload() data: { id: string } & TableState,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PurchaseItemCandidateRowDto[]; count: number }> {
    const { id, ...state } = data;
    this.logger.log(`site.purchases.items.candidatesTable — id: ${id}`);
    return this.service.findCandidatesTable(id, headers.siteId, sites, state);
  }

  // Returns one page of an item's allocations to suppliers
  @MessagePattern({ cmd: 'site.purchases.items.allocations.table' })
  allocationsTable(
    @Payload() data: { id: string; itemId: string } & TableState,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PurchaseItemAllocationRowDto[]; count: number }> {
    const { id, itemId, ...state } = data;
    this.logger.log(`site.purchases.items.allocations.table — id: ${id}, item: ${itemId}`);
    return this.service.findAllocationsTable(id, itemId, state, sites, headers);
  }

  // Returns one page of the document lines that move an item
  @MessagePattern({ cmd: 'site.purchases.items.documents.table' })
  documentsTable(
    @Payload() data: { id: string; itemId: string } & TableState,
  ): Promise<{ result: PurchaseItemDocumentDto[]; count: number }> {
    const { id, itemId, ...state } = data;
    this.logger.log(`site.purchases.items.documents.table — id: ${id}, item: ${itemId}`);
    return this.service.findDocumentsTable(id, itemId, state);
  }

  // Counts the site's items on a purchase in each bucket of the items table
  @MessagePattern({ cmd: 'site.purchases.items.findFacets' })
  findFacets(@Payload() data: { id: string }): Promise<PurchaseItemFacets> {
    this.logger.log(`site.purchases.items.findFacets — id: ${data.id}`);
    return this.service.findFacets(data.id);
  }

  // Counts what an item's page lists
  @MessagePattern({ cmd: 'site.purchases.items.findCounts' })
  findCounts(@Payload() data: { id: string; itemId: string }): Promise<PurchaseItemCountsDto> {
    this.logger.log(`site.purchases.items.findCounts — id: ${data.id}, item: ${data.itemId}`);
    return this.service.findCounts(data.id, data.itemId);
  }

  // Returns how far an item has got, in all and per supplier
  @MessagePattern({ cmd: 'site.purchases.items.findProgress' })
  findProgress(@Payload() data: { id: string; itemId: string }): Promise<PurchaseItemProgressDto> {
    this.logger.log(`site.purchases.items.findProgress — id: ${data.id}, item: ${data.itemId}`);
    return this.service.findProgress(data.id, data.itemId);
  }

  // Returns the site's stock of an item, or null while it does not carry it
  @MessagePattern({ cmd: 'site.purchases.items.findSiteStock' })
  findSiteStock(
    @Payload() data: { id: string; itemId: string },
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<PurchaseItemSiteStockDto | null> {
    this.logger.log(`site.purchases.items.findSiteStock — id: ${data.id}, item: ${data.itemId}`);
    return this.service.findSiteStock(data.id, data.itemId, sites);
  }

  // Removes an item from a purchase the site raised while it is not allocated or released
  @MessagePattern({ cmd: 'site.purchases.items.delete' })
  delete(
    @Payload() data: { id: string; itemId: string },
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.delete — id: ${data.id}, item: ${data.itemId}`);
    return this.service.delete(data.id, data.itemId, headers);
  }

  // Removes many items from a purchase the site raised at once
  @MessagePattern({ cmd: 'site.purchases.items.bulkDelete' })
  bulkDelete(
    @Payload() dto: BulkDeletePurchaseItemsDto,
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`site.purchases.items.bulkDelete — id: ${dto.id}, ${dto.itemIds.length} items`);
    return this.service.bulkDelete(dto, headers);
  }
}
