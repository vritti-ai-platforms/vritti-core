import type { PurchaseItemFacets } from '@domain/purchase-items/dto/entity/purchase-item-table-row.dto';
import { BulkCreatePurchaseItemsDto } from '@domain/purchase-items/dto/request/bulk-create-purchase-items.dto';
import { BulkDeletePurchaseItemsDto } from '@domain/purchase-items/dto/request/bulk-delete-purchase-items.dto';
import { BulkSetPurchaseItemsDefaultOrderDateDto } from '@domain/purchase-items/dto/request/bulk-set-purchase-items-default-order-date.dto';
import { BulkSetPurchaseItemsNeededByDto } from '@domain/purchase-items/dto/request/bulk-set-purchase-items-needed-by.dto';
import { CreatePurchaseItemDto } from '@domain/purchase-items/dto/request/create-purchase-item.dto';
import { UpdatePurchaseItemDto } from '@domain/purchase-items/dto/request/update-purchase-item.dto';
import type { SiteTaxContextDto } from '@domain/site-workspaces/dto/request/site-tax-context.dto';
import { Controller, Logger } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import type { TableState } from '@vritti/api-sdk/data-table';
import type { CreateResponseDto, SuccessResponseDto } from '@vritti/api-sdk/responses';
import { type NatsHeaders, type NatsSiteContext } from '@vritti/platform/tenancy';
import { RpcNatsHeaders, RpcSiteContexts } from '@vritti/platform/tenancy/nats';
import type { PurchaseItemCandidateRowDto } from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-candidate-row.dto';
import type { PurchaseItemComparisonDto } from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-detail.dto';
import type { PurchaseItemRowDto } from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-row.dto';
import type { PurchaseItemSiteStockDto } from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-site-stock.dto';
import type {
  PurchaseItemCountsDto,
  PurchaseItemDocumentDto,
  PurchaseItemProgressDto,
  PurchaseItemViewDto,
} from '@/modules/purchasing-org/purchases/items/root/dto/entity/purchase-item-view.dto';
import type { PurchaseSupplySitesDto } from './dto/entity/purchase-supply-sites.dto';
import { PurchaseSupplySitesQueryDto } from './dto/request/purchase-supply-sites-query.dto';
import { PurchasesItemsService } from './services/purchases-items.service';

@Controller()
export class PurchasesItemsController {
  private readonly logger = new Logger(PurchasesItemsController.name);

  constructor(private readonly service: PurchasesItemsService) {}

  // Adds a purchase item for a site of the purchasing organization, refusing an item the purchase already has for it
  @MessagePattern({ cmd: 'po.purchases.items.create' })
  create(
    @Payload() dto: CreatePurchaseItemDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ id: string }>> {
    this.logger.log(`po.purchases.items.create — id: ${dto.id}, site: ${dto.siteId}, item: ${dto.inventoryItemId}`);
    return this.service.create(dto, sites, headers);
  }

  // Adds many items for one site to a purchase at once, each a new line
  @MessagePattern({ cmd: 'po.purchases.items.bulkCreate' })
  bulkCreate(
    @Payload() dto: BulkCreatePurchaseItemsDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<CreateResponseDto<{ added: number }>> {
    this.logger.log(`po.purchases.items.bulkCreate — id: ${dto.id}, site: ${dto.siteId}, ${dto.items.length} items`);
    return this.service.bulkCreate(dto, sites, headers);
  }

  // Changes a purchase item; a new default order date moves the allocations that kept the old one
  @MessagePattern({ cmd: 'po.purchases.items.update' })
  update(
    @Payload() dto: UpdatePurchaseItemDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.update — id: ${dto.id}, item: ${dto.itemId}`);
    return this.service.update(dto, sites, headers);
  }

  // Sets or clears the default order date of many of a purchase's items at once
  @MessagePattern({ cmd: 'po.purchases.items.bulkSetDefaultOrderDate' })
  bulkSetDefaultOrderDate(
    @Payload() dto: BulkSetPurchaseItemsDefaultOrderDateDto,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<SuccessResponseDto> {
    this.logger.log(
      `po.purchases.items.bulkSetDefaultOrderDate — id: ${dto.id}, ${dto.purchaseItemIds.length} items, date: ${dto.defaultOrderDate}`,
    );
    return this.service.bulkSetDefaultOrderDate(dto, sites);
  }

  // Sets or clears the needed-by date of many of a purchase's items at once
  @MessagePattern({ cmd: 'po.purchases.items.bulkSetNeededBy' })
  bulkSetNeededBy(@Payload() dto: BulkSetPurchaseItemsNeededByDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.bulkSetNeededBy — id: ${dto.id}, ${dto.purchaseItemIds.length} items`);
    return this.service.bulkSetNeededBy(dto);
  }

  // Returns one purchase item as its own page shows it
  @MessagePattern({ cmd: 'po.purchases.items.findById' })
  findById(
    @Payload() data: { id: string; itemId: string },
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<PurchaseItemViewDto> {
    this.logger.log(`po.purchases.items.findById — id: ${data.id}, item: ${data.itemId}`);
    return this.service.findById(data.id, data.itemId, sites);
  }

  // Returns one page of a purchase's items with how far each has got
  @MessagePattern({ cmd: 'po.purchases.items.table' })
  table(
    @Payload() data: { id: string } & TableState,
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<{ result: PurchaseItemRowDto[]; count: number }> {
    const { id, ...state } = data;
    this.logger.log(`po.purchases.items.table — id: ${id}`);
    return this.service.findForTable(id, state, sites);
  }

  // Returns one page of the items the site in the table context carries that the purchase does not hold for it yet, to
  // add from
  @MessagePattern({ cmd: 'po.purchases.items.candidatesTable' })
  candidatesTable(
    @Payload() data: { id: string } & TableState,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PurchaseItemCandidateRowDto[]; count: number }> {
    const { id, ...state } = data;
    this.logger.log(`po.purchases.items.candidatesTable — id: ${id}`);
    return this.service.findCandidatesForTable(id, state, sites, headers);
  }

  // Returns one page of the document lines that move a purchase item
  @MessagePattern({ cmd: 'po.purchases.items.documents.table' })
  documentsTable(
    @Payload() data: { id: string; itemId: string } & TableState,
  ): Promise<{ result: PurchaseItemDocumentDto[]; count: number }> {
    const { id, itemId, ...state } = data;
    this.logger.log(`po.purchases.items.documents.table — id: ${id}, item: ${itemId}`);
    return this.service.findDocumentsTable(id, itemId, state);
  }

  // Counts a purchase's items in each bucket of the items table
  @MessagePattern({ cmd: 'po.purchases.items.findFacets' })
  findFacets(@Payload() data: { id: string }): Promise<PurchaseItemFacets> {
    this.logger.log(`po.purchases.items.findFacets — id: ${data.id}`);
    return this.service.findFacets(data.id);
  }

  // Returns one page of a purchase's items, each with the quotation lines that quote it and its allocations
  @MessagePattern({ cmd: 'po.purchases.items.findComparison' })
  findComparison(
    @Payload() data: { id: string; siteTaxContexts: SiteTaxContextDto[] } & TableState,
    @RpcSiteContexts() sites: NatsSiteContext[],
    @RpcNatsHeaders() headers: NatsHeaders,
  ): Promise<{ result: PurchaseItemComparisonDto[]; count: number }> {
    const { id, siteTaxContexts, ...state } = data;
    this.logger.log(`po.purchases.items.findComparison — id: ${id}`);
    return this.service.findComparison(id, state, sites, { siteTaxContexts, workspace: headers });
  }

  // Counts what a purchase item's page lists
  @MessagePattern({ cmd: 'po.purchases.items.findCounts' })
  findCounts(@Payload() data: { id: string; itemId: string }): Promise<PurchaseItemCountsDto> {
    this.logger.log(`po.purchases.items.findCounts — id: ${data.id}, item: ${data.itemId}`);
    return this.service.findCounts(data.id, data.itemId);
  }

  // Returns how far a purchase item has got, in all and per supplier
  @MessagePattern({ cmd: 'po.purchases.items.findProgress' })
  findProgress(@Payload() data: { id: string; itemId: string }): Promise<PurchaseItemProgressDto> {
    this.logger.log(`po.purchases.items.findProgress — id: ${data.id}, item: ${data.itemId}`);
    return this.service.findProgress(data.id, data.itemId);
  }

  // Returns the purchase item's stock at its site, or null while the site does not carry it
  @MessagePattern({ cmd: 'po.purchases.items.findSiteStock' })
  findSiteStock(
    @Payload() data: { id: string; itemId: string },
    @RpcSiteContexts() sites: NatsSiteContext[],
  ): Promise<PurchaseItemSiteStockDto | null> {
    this.logger.log(`po.purchases.items.findSiteStock — id: ${data.id}, item: ${data.itemId}`);
    return this.service.findSiteStock(data.id, data.itemId, sites);
  }

  // Returns the sites a purchase's items, or the items or allocations named, are for and our own sites that may supply them
  @MessagePattern({ cmd: 'po.purchases.items.findSupplySites' })
  findSupplySites(@Payload() query: PurchaseSupplySitesQueryDto): Promise<PurchaseSupplySitesDto> {
    this.logger.log('po.purchases.items.findSupplySites');
    return this.service.findSupplySites(query);
  }

  // Removes a purchase item
  @MessagePattern({ cmd: 'po.purchases.items.delete' })
  delete(@Payload() data: { id: string; itemId: string }): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.delete — id: ${data.id}, item: ${data.itemId}`);
    return this.service.delete(data.id, data.itemId);
  }

  // Removes many items from a purchase at once
  @MessagePattern({ cmd: 'po.purchases.items.bulkDelete' })
  bulkDelete(@Payload() dto: BulkDeletePurchaseItemsDto): Promise<SuccessResponseDto> {
    this.logger.log(`po.purchases.items.bulkDelete — id: ${dto.id}, ${dto.itemIds.length} items`);
    return this.service.bulkDelete(dto);
  }
}
